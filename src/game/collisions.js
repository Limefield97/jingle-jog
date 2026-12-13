// Lane and height checks. Pure.
export const OBSTACLES = new Set(['reindeer', 'log', 'garland']);
export const POWERS = new Set(['shield', 'magnet', 'double', 'sleigh']);
export const PICKUPS = new Set(['present', 'golden', 'gift', 'angel', ...POWERS]);

// runner: {x, y, ducking}. Returns {hits, collected}; the caller applies the rules.
export function checkCollisions(runner, entities, dist, cfg, assist = false, magnet = false) {
  const hitScale = assist ? cfg.assistHitScale : 1, reach = assist ? cfg.assistPickupScale : 1;
  const hits = [], collected = [];
  for (const e of entities) {
    if (e.taken || e.dead) continue;
    const dz = Math.abs(e.dist - dist);
    if (dz > 2) continue;
    if (Math.abs(e.lane * cfg.laneWidth - runner.x) > cfg.laneWidth * (PICKUPS.has(e.type) ? 0.38 * Math.min(reach, 1.3) : 0.38 * (assist ? 0.9 : 1))) continue;
    if (PICKUPS.has(e.type)) {
      const h = e.air ? 2.1 : 0.7;
      if (dz < 0.9 * reach && (magnet || Math.abs(runner.y + 0.9 - h) < 1.1)) collected.push(e);
    } else if (OBSTACLES.has(e.type)) {
      if (dz > (cfg.obstacles[e.type].depth / 2 + 0.3) * hitScale) continue;
      if (e.type === 'reindeer' && runner.y < 1.7) hits.push(e);
      else if (e.type === 'log' && runner.y < 0.75) hits.push(e);
      else if (e.type === 'garland' && !runner.ducking) hits.push(e);
    }
  }
  return { hits, collected };
}
