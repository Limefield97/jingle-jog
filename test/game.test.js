import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { PATTERNS, createSpawner, mulberry32 } from '../src/game/track.js';
import { checkCollisions } from '../src/game/collisions.js';
import { createRunner } from '../src/game/runner.js';
import { createPlayerSim, createRound, speedAt } from '../src/game/modes.js';

const G = CONFIG.game;

test('every pattern leaves a safe move at each obstacle position', () => {
  for (const p of PATTERNS) {
    const ds = [...new Set(p.items.map((i) => i.d))];
    for (const d of ds) {
      const here = p.items.filter((i) => i.d === d);
      const reindeerLanes = new Set(here.filter((i) => i.type === 'reindeer').map((i) => i.lane));
      assert.ok(reindeerLanes.size <= 2, `${p.id} blocks all lanes with reindeer at d=${d}`);
      const logs = here.filter((i) => i.type === 'log').length, gar = here.filter((i) => i.type === 'garland').length;
      assert.ok(!(logs && gar), `${p.id} mixes jump and duck at the same spot`);
    }
    // Combined: a reindeer and a log in different lanes at the same d is fine only if a lane is free of both.
    for (const d of ds) {
      const blocked = new Set(p.items.filter((i) => i.d === d && (i.type === 'reindeer' || i.type === 'log')).map((i) => i.lane));
      const logs = p.items.filter((i) => i.d === d && i.type === 'log').length;
      assert.ok(blocked.size < 3 || logs === 3, `${p.id} has an unavoidable mixed wall at d=${d}`);
    }
  }
});

test('at least 10 patterns over three tiers', () => {
  assert.ok(PATTERNS.length >= 10);
  assert.deepEqual([...new Set(PATTERNS.map((p) => p.tier))].sort(), ['easy', 'hard', 'medium']);
});

test('no obstacles during the warm-up distance', () => {
  for (let seed = 1; seed < 30; seed++) {
    const sp = createSpawner(mulberry32(seed)), ents = [];
    sp.fill(ents, 0); sp.fill(ents, 40);
    const early = ents.filter((e) => e.dist < sp.warmupDist && ['reindeer', 'log', 'garland'].includes(e.type));
    assert.equal(early.length, 0);
  }
});

test('first obstacle is at least 1.2 s ahead at start speed', () => {
  const sp = createSpawner(mulberry32(5));
  assert.ok(sp.warmupDist >= G.startSpeed * G.warmupSec);
});

test('speed ramps and stays under max', () => {
  assert.equal(speedAt(0), G.startSpeed);
  assert.ok(speedAt(300) > G.startSpeed && speedAt(1e6) <= G.maxSpeed + 1e-9);
});

test('jump height and duration are fixed', () => {
  const r = createRunner(G); let peak = 0, t = 0;
  r.update(0.016, { jump: true });
  while (r.jumpT >= 0 && t < 2) { r.update(0.016, {}); peak = Math.max(peak, r.y); t += 0.016; }
  assert.ok(Math.abs(peak - G.jumpHeight) < 0.1);
  assert.ok(Math.abs(t - G.jumpSec) < 0.1);
});

test('collisions: lane, jump over log, duck under garland, reindeer needs a lane change', () => {
  const at = (type, lane) => [{ id: 1, type, lane, dist: 10, taken: false }];
  const run = (over) => ({ x: 0, y: 0, ducking: false, ...over });
  assert.equal(checkCollisions(run(), at('log', 0), 10, G).hits.length, 1);
  assert.equal(checkCollisions(run({ y: 1 }), at('log', 0), 10, G).hits.length, 0);
  assert.equal(checkCollisions(run(), at('log', 1), 10, G).hits.length, 0);
  assert.equal(checkCollisions(run({ ducking: true }), at('garland', 0), 10, G).hits.length, 0);
  assert.equal(checkCollisions(run(), at('garland', 0), 10, G).hits.length, 1);
  assert.equal(checkCollisions(run({ y: 1.5 }), at('reindeer', 0), 10, G).hits.length, 1);
  assert.equal(checkCollisions(run(), at('present', 0), 10, G).collected.length, 1);
});

test('standing still: warm-up is safe, then the run ends and presents were counted', () => {
  const sim = createPlayerSim({ seed: 3 });
  let crashedAt = null;
  for (let t = 0; t < 120 && crashedAt === null; t += 1 / 60) {
    const ev = sim.update(1 / 60, { lane: 0 });
    if (ev.some((e) => e.type === 'crash')) crashedAt = t;
  }
  assert.ok(crashedAt > G.warmupSec, `crashed at ${crashedAt}`);
  assert.equal(sim.state, 'crashed');
  assert.ok(sim.presents > 0 && sim.score >= sim.presents);
});

test('round ends when every player has crashed; one crash does not end it', () => {
  const round = createRound({ players: [{}, {}], seed: 1 });
  round.sims[0].state = 'crashed'; round.sims[0].runner.crash();
  assert.equal(round.over, false);
  round.sims[1].state = 'crashed'; round.sims[1].runner.crash();
  assert.equal(round.over, true);
});

test('hitRule hearts and stumble keep the run alive', () => {
  for (const rule of ['stumble', 'hearts']) {
    const cfg = { ...G, hitRule: rule, warmupSec: 0 };
    const sim = createPlayerSim({ seed: 3, cfg });
    for (let i = 0; i < 60 * 8; i++) sim.update(1 / 60, { lane: 0 });
    assert.equal(sim.state, 'running', rule);
  }
});
