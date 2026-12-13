// One-player detector: the whole camera frame belongs to one person. No calibration.
// Lane = which third of the frame the hips are in (mirrored). Jump/duck = shoulder height
// versus a slow baseline, in fractions of frame height.
export const SOLO = { zoneHyst: 0.04, jump: 0.06, duck: 0.10, baselineSec: 1, jumpCooldown: 0.4, duckMinSec: 0.4 };

export function createSoloDetector(cfg = SOLO) {
  let lane = 0, base = null, lastT = null, lastJump = -9, duckUntil = -9;
  return {
    update(m, t) {   // m: smoothed {hipX (mirrored), shY}
      const dt = lastT === null ? 0 : Math.min(t - lastT, 0.2); lastT = t;
      const x = m.hipX;
      const a = 1 / 3, b = 2 / 3, h = cfg.zoneHyst;
      if (lane === 0) { if (x < a - h) lane = -1; else if (x > b + h) lane = 1; }
      else if (lane === -1) { if (x > a + h) lane = 0; }
      else if (x < b - h) lane = 0;
      if (base === null) base = m.shY;
      const dev = base - m.shY;           // + when shoulders are above baseline
      let jump = false;
      if (dev > cfg.jump && t - lastJump > cfg.jumpCooldown) { jump = true; lastJump = t; }
      if (-dev > cfg.duck) duckUntil = t + cfg.duckMinSec;
      if (Math.abs(dev) < 0.04) base += (m.shY - base) * Math.min(dt / cfg.baselineSec, 1);   // follow slow drift only
      return { lane, ducking: t < duckUntil, jump, handsUp: false, handsProgress: 0, flap: false, relX: x, up: dev, shUp: dev, solo: true };
    },
  };
}
