// Lane and height checks. Pure.
export const OBSTACLES = new Set(['reindeer', 'log', 'garland']);

// runner: {x, y, ducking}. Returns {hits, collected}; the caller applies the rules.
export function checkCollisions(runner, entities, dist, cfg) {
  const hits = [], collected = [];
  for (const e of entities) {
    if (e.taken || e.dead) continue;
    const dz = Math.abs(e.dist - dist);
    if (dz > 2) continue;
    if (Math.abs(e.lane * cfg.laneWidth - runner.x) > cfg.laneWidth * 0.38) continue;
    if (e.type === 'present' || e.type === 'golden') {
      const h = e.air ? 2.1 : 0.7;
      if (dz < 0.9 && Math.abs(runner.y + 0.9 - h) < 1.1) collected.push(e);
    } else if (OBSTACLES.has(e.type)) {
      if (dz > cfg.obstacles[e.type].depth / 2 + 0.3) continue;
      if (e.type === 'reindeer' && runner.y < 1.7) hits.push(e);
      else if (e.type === 'log' && runner.y < 0.75) hits.push(e);
      else if (e.type === 'garland' && !runner.ducking) hits.push(e);
    }
  }
  return { hits, collected };
}
