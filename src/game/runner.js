// One player's avatar state: lane, jump, duck, crash. Pure.
export function createRunner(cfg) {
  const r = {
    lane: 0, x: 0, y: 0, ducking: false, crashed: false, crashT: 0, jumpT: -1, stumbleT: 0, jumps: 0,
    update(dt, input = {}) {
      if (r.crashed) { r.crashT += dt; r.y = 0; r.ducking = false; return; }
      r.lane = input.lane ?? 0;
      r.x += (r.lane * cfg.laneWidth - r.x) * (1 - Math.exp(-dt * cfg.laneSnapPerSec));
      if (input.jump && r.jumpT < 0) { r.jumpT = 0; r.jumps++; }
      if (r.jumpT >= 0) {
        r.jumpT += dt;
        const u = r.jumpT / cfg.jumpSec;
        if (u >= 1) { r.jumpT = -1; r.y = 0; } else r.y = 4 * cfg.jumpHeight * u * (1 - u);
      }
      r.ducking = !!input.ducking && r.jumpT < 0;
      if (r.stumbleT > 0) r.stumbleT -= dt;
    },
    crash() { r.crashed = true; r.crashT = 0; },
  };
  return r;
}
