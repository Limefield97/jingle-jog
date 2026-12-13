// Per-player calibration and gesture detection. Pure logic, no DOM.
// Input: 33 raw landmarks per frame (unmirrored camera coords). We mirror x so "left" is the
// player's left as seen on screen. All thresholds are multiples of the player's own
// shoulder width / torso length, measured during calibration.
import { CONFIG } from '../config.js';

const NOSE = 0, L_SH = 11, R_SH = 12, L_WR = 15, R_WR = 16, L_HIP = 23, R_HIP = 24;

// ---- One Euro filter ----
export class OneEuro {
  constructor({ minCutoff, beta, dCutoff } = CONFIG.smoothing) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0; this.t = null;
  }
  static alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(v, t) {
    if (this.x === null) { this.x = v; this.t = t; return v; }
    const dt = Math.max(t - this.t, 1e-3);
    const dRaw = (v - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dRaw - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (v - this.x);
    this.t = t;
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; this.t = null; }
}

const median = (a) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };

// Reduce 33 landmarks to the few smoothed measurements gestures need.
export function createMeasurer() {
  const keys = ['hipX', 'hipY', 'shX', 'shY', 'noseY', 'lwY', 'rwY', 'shW', 'torso'];
  const f = Object.fromEntries(keys.map((k) => [k, new OneEuro()]));
  const vis = (p) => (p.visibility ?? 1);
  return {
    reset() { keys.forEach((k) => f[k].reset()); },
    measure(lm, t) {
      const lsh = lm[L_SH], rsh = lm[R_SH], lh = lm[L_HIP], rh = lm[R_HIP];
      const hipX = 1 - (lh.x + rh.x) / 2, hipY = (lh.y + rh.y) / 2;
      const shX = 1 - (lsh.x + rsh.x) / 2, shY = (lsh.y + rsh.y) / 2;
      const m = {
        hipX: f.hipX.filter(hipX, t), hipY: f.hipY.filter(hipY, t),
        shX: f.shX.filter(shX, t), shY: f.shY.filter(shY, t),
        noseY: f.noseY.filter(lm[NOSE].y, t),
        shW: f.shW.filter(Math.hypot(lsh.x - rsh.x, lsh.y - rsh.y), t),
        torso: f.torso.filter(Math.hypot(shX - (1 - (lh.x + rh.x) / 2), shY - hipY), t),
      };
      const minV = CONFIG.gestures.minLandmarkVisibility;
      m.wristsOk = vis(lm[L_WR]) >= minV && vis(lm[R_WR]) >= minV;
      m.lwY = f.lwY.filter(lm[L_WR].y, t); m.rwY = f.rwY.filter(lm[R_WR].y, t);
      return m;
    },
  };
}

// ---- Calibration ----
export function createCalibrator(cfg = CONFIG.calibration) {
  let samples = [], startT = null;
  return {
    reset() { samples = []; startT = null; },
    // m = measurement or null when the player is not present. Returns {progress, done, calibration}.
    add(m, t) {
      if (!m) { samples = []; startT = null; return { progress: 0, done: false }; }
      if (startT === null) startT = t;
      samples.push(m);
      const progress = Math.min((t - startT) / cfg.durationSec, 1);
      if (progress >= 1 && samples.length >= cfg.minSamples) {
        const c = {
          x: median(samples.map((s) => s.hipX)), y: median(samples.map((s) => s.hipY)),
          shY: median(samples.map((s) => s.shY)),
          shW: median(samples.map((s) => s.shW)), torso: median(samples.map((s) => s.torso)),
        };
        return { progress: 1, done: true, calibration: c };
      }
      return { progress, done: false };
    },
  };
}

// ---- Hands up: both wrists above nose, held. Fires once, re-arms when hands drop. Needs no calibration. ----
export function createHandsUp(holdSec = CONFIG.gestures.handsUpHoldSec) {
  let held = null, fired = false;
  return {
    reset() { held = null; fired = false; },
    update(m, t) {
      let fire = false, progress = 0;
      if (m && m.wristsOk && m.lwY < m.noseY && m.rwY < m.noseY) {
        if (held === null) held = t;
        progress = Math.min((t - held) / holdSec, 1);
        if (progress >= 1 && !fired) { fire = true; fired = true; }
      } else { held = null; fired = false; }
      return { fire, progress };
    },
  };
}

// ---- Gesture detection ----
// zoneSlot (0 left half, 1 right half): lanes are three wide zones across that half of the frame.
// Without it, lanes are measured from the calibrated neutral position.
export function createDetector(cal, cfg = CONFIG.gestures, zoneSlot = null) {
  let lane = 0;                   // -1, 0, 1
  let hist = [];                  // recent {t, hipX, hipY, shY}
  let lastJump = -Infinity;
  let duckUntil = -Infinity, ducking = false;
  const hands = createHandsUp(cfg.handsUpHoldSec);
  let flapState = 'idle', flapT = 0;

  return {
    calibration: cal,
    reset() { lane = 0; hist = []; ducking = false; hands.reset(); flapState = 'idle'; },
    // Returns state plus one-shot events: jump, handsUp, flap.
    update(m, t) {
      const sw = cal.shW, tl = cal.torso;
      const relX = (m.hipX - cal.x) / sw;
      const up = (cal.y - m.hipY) / tl;             // + when hips rise
      const shUp = (cal.shY - m.shY) / tl;

      // Lane: a position with hysteresis.
      if (zoneSlot !== null) {
        const u = (m.hipX - zoneSlot * 0.5) / 0.5, h = 0.04;   // 0..1 across this player's half
        if (lane === 0) { if (u < 1 / 3 - h) lane = -1; else if (u > 2 / 3 + h) lane = 1; }
        else if (lane === -1) { if (u > 1 / 3 + h) lane = 0; }
        else if (u < 2 / 3 - h) lane = 0;
      } else if (lane === 0) { if (relX < -cfg.laneEnter) lane = -1; else if (relX > cfg.laneEnter) lane = 1; }
      else if (lane === -1) { if (relX > -cfg.laneExit) lane = 0; }
      else if (relX < cfg.laneExit) lane = 0;

      // Jump: displacement above neutral, upward velocity, and little sideways travel.
      hist.push({ t, x: m.hipX, y: m.hipY, shY: m.shY });
      while (hist.length && t - hist[0].t > cfg.jumpWindowSec) hist.shift();
      let jump = false;
      if (hist.length > 2) {
        const first = hist[0];
        const rise = (first.y - m.hipY) / tl;
        const shRise = (first.shY - m.shY) / tl;
        const lateral = Math.abs(m.hipX - first.x) / sw;
        if (up > cfg.jumpRise && rise > cfg.jumpVelocityRise && shRise > cfg.jumpShoulderRise * 0.5
            && shUp > cfg.jumpShoulderRise && lateral < cfg.jumpMaxLateral && t - lastJump > cfg.jumpCooldownSec) {
          jump = true; lastJump = t;
        }
      }

      // Duck: held, minimum duration.
      const duckNow = (-up > cfg.duckHip) || (-shUp > cfg.duckShoulder);
      if (duckNow) duckUntil = t + cfg.duckMinSec;
      ducking = t < duckUntil;

      const h = hands.update(m, t);
      const handsUp = h.fire, handsProgress = h.progress;

      // Flap: both wrists high (above shoulders) then low (below shoulders).
      let flap = false;
      if (m.wristsOk) {
        const lw = (m.shY - m.lwY) / tl, rw = (m.shY - m.rwY) / tl;   // + when wrist above shoulder line
        const high = lw > cfg.flapUp && rw > cfg.flapUp;
        const low = lw < cfg.flapDown && rw < cfg.flapDown;
        if (high) { flapState = 'high'; flapT = t; }
        else if (low && flapState === 'high') { if (t - flapT <= cfg.flapMaxSec) flap = true; flapState = 'idle'; }
        else if (flapState === 'high' && t - flapT > cfg.flapMaxSec) flapState = 'idle';
      }

      return { lane, ducking, jump, handsUp, handsProgress, flap, relX, up, shUp };
    },
  };
}
