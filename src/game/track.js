// Hand-authored track patterns and the spawner that lays them out.
// Lanes are -1, 0, 1. `d` is the distance in meters from the start of the chunk.
// Every pattern leaves at least one safe move; tests check this.
import { CONFIG } from '../config.js';

const row = (type, lane, from, to, step = 2, extra = {}) => {
  const out = [];
  for (let d = from; d <= to + 1e-9; d += step) out.push({ type, lane, d, ...extra });
  return out;
};
const across = (type, d) => [-1, 0, 1].map((lane) => ({ type, lane, d }));

export const PATTERNS = [
  // easy
  { id: 'row-mid', tier: 'easy', obstacles: false, len: 14, items: row('present', 0, 0, 12) },
  { id: 'zigzag', tier: 'easy', obstacles: false, len: 18, items: [
    ...row('present', -1, 0, 4), ...row('present', 0, 6, 10), ...row('present', 1, 12, 16)] },
  { id: 'reindeer-mid', tier: 'easy', len: 22, items: [
    { type: 'reindeer', lane: 0, d: 12 }, ...row('present', 1, 6, 18), ...row('present', 0, 0, 6)] },
  { id: 'log-jump', tier: 'easy', len: 22, items: [...across('log', 12), ...row('present', 0, 0, 8)] },
  { id: 'garland-duck', tier: 'easy', len: 22, items: [...across('garland', 12), ...row('present', 0, 0, 8)] },
  // medium
  { id: 'gap-middle', tier: 'medium', len: 24, items: [
    { type: 'reindeer', lane: -1, d: 12 }, { type: 'reindeer', lane: 1, d: 12 }, ...row('present', 0, 4, 20)] },
  { id: 'present-arc-log', tier: 'medium', len: 24, items: [
    ...across('log', 12), { type: 'present', lane: 0, d: 8, air: true }, { type: 'present', lane: 0, d: 10, air: true },
    { type: 'present', lane: 0, d: 12, air: true }, { type: 'present', lane: 0, d: 14, air: true }, { type: 'present', lane: 0, d: 16, air: true }] },
  { id: 'left-block-logs', tier: 'medium', len: 26, items: [
    { type: 'log', lane: -1, d: 12 }, { type: 'log', lane: 0, d: 12 }, ...row('present', 1, 6, 20), { type: 'golden', lane: 1, d: 22 }] },
  { id: 'golden-risk', tier: 'medium', len: 26, items: [
    { type: 'reindeer', lane: 0, d: 10 }, { type: 'reindeer', lane: 1, d: 10 }, { type: 'golden', lane: -1, d: 10 },
    ...row('present', -1, 14, 22)] },
  // hard
  { id: 'duck-then-jump', tier: 'hard', len: 34, items: [...across('garland', 10), ...across('log', 24), ...row('present', 0, 14, 20)] },
  { id: 'slalom', tier: 'hard', len: 40, items: [
    { type: 'reindeer', lane: -1, d: 10 }, { type: 'reindeer', lane: 0, d: 10 },
    { type: 'reindeer', lane: 1, d: 22 }, { type: 'reindeer', lane: 0, d: 22 }, ...row('present', 1, 12, 20), ...row('present', -1, 24, 32)] },
  { id: 'wall-then-garland', tier: 'hard', len: 36, items: [
    { type: 'reindeer', lane: 0, d: 10 }, { type: 'reindeer', lane: 1, d: 10 }, ...across('garland', 24), ...row('present', -1, 4, 18)] },
];

export function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createSpawner(rng = Math.random, cfg = CONFIG.game) {
  const warmupDist = cfg.startSpeed * cfg.warmupSec + 12;   // obstacle-free zone, plus telegraph room
  let next = cfg.firstChunkDist, id = 0, lastId = null;

  function pick(dist) {
    const p = Math.min(dist / 800, 1);
    const pool = PATTERNS.filter((pt) => (dist < warmupDist ? pt.obstacles === false : !(pt.tier === 'hard' && dist < 150)) && pt.id !== lastId);
    const w = (pt) => (pt.tier === 'easy' ? 1 - 0.7 * p : pt.tier === 'medium' ? 0.4 + 0.2 * p : 0.1 + 0.6 * p);
    let r = rng() * pool.reduce((a, pt) => a + w(pt), 0);
    for (const pt of pool) { r -= w(pt); if (r <= 0) return pt; }
    return pool[pool.length - 1];
  }

  return {
    warmupDist,
    // Appends entities until the track is laid out `spawnAhead` meters past the runner.
    fill(entities, runnerDist) {
      while (next < runnerDist + cfg.spawnAhead) {
        const pat = pick(next), mirror = rng() < 0.5;
        lastId = pat.id;
        for (const it of pat.items) {
          entities.push({ id: ++id, type: it.type, lane: mirror ? -it.lane : it.lane, dist: next + it.d, air: !!it.air, taken: false });
        }
        next += pat.len + cfg.chunkGap;
      }
    },
  };
}
