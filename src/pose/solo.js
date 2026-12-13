// One-player detector: the whole camera frame belongs to one person. No calibration.
// Lane = which third of the frame the hips are in (mirrored). Jump/duck = shoulder height
// versus a slow baseline, in fractions of frame height.
// jump and duck are in torso lengths (shoulder to hip), so small kids and adults need the same relative movement.
export const SOLO = { zoneHyst: 0.04, jump: 0.10, duck: 0.17, driftBand: 0.15, baselineSec: 1, jumpCooldown: 0.4, duckMinSec: 0.4 };

export function createSoloDetector(cfg = SOLO) {
  let lane = 0, base = null, lastT = null, lastJump = -9, duckUntil = -9, flapState = 'idle', flapT = -9;
  return {
    update(m, t) {   // m: smoothed {hipX (mirrored), shY}
      const dt = lastT === null ? 0 : Math.min(t - lastT, 0.2); lastT = t;
      const x = m.hipX;
      const a = 1 / 3, b = 2 / 3, h = cfg.zoneHyst;
      if (lane === 0) { if (x < a - h) lane = -1; else if (x > b + h) lane = 1; }
      else if (lane === -1) { if (x > a + h) lane = 0; }
      else if (x < b - h) lane = 0;
      if (base === null) base = m.shY;
      const tl = Math.max(m.torso || 0.25, 0.1);
      const dev = (base - m.shY) / tl;    // torso lengths; + when shoulders are above baseline
      let jump = false;
      if (dev > cfg.jump && t - lastJump > cfg.jumpCooldown) { jump = true; lastJump = t; }
      if (-dev > cfg.duck) duckUntil = t + cfg.duckMinSec;
      if (Math.abs(dev) < cfg.driftBand) base += (m.shY - base) * Math.min(dt / cfg.baselineSec, 1);   // follow slow drift only
      // Flap: both wrists above the shoulder line, then both below it, within 0.9 s.
      let flap = false;
      if (m.wristsOk) {
        const high = m.lwY < m.shY - 0.03 && m.rwY < m.shY - 0.03, low = m.lwY > m.shY + 0.04 && m.rwY > m.shY + 0.04;
        if (high) { flapState = 'high'; flapT = t; }
        else if (low && flapState === 'high') { flap = t - flapT < 0.9; flapState = 'idle'; }
      }
      if (flap) jump = false;
      return { lane, ducking: t < duckUntil, jump, handsUp: false, handsProgress: 0, flap, relX: x, up: dev, shUp: dev, solo: true };
    },
  };
}
