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

test('kid assist: slower, smaller hitbox, bigger pickup reach', () => {
  const sim = createPlayerSim({ seed: 1, assist: true });
  assert.ok(Math.abs(sim.speed - G.startSpeed * G.assist.speedMul) < 1e-9);
  const run = { x: 0, y: 0, ducking: false };
  const log = [{ id: 1, type: 'log', lane: 0, dist: 10.7, taken: false }];
  assert.equal(checkCollisions(run, log, 10, G, false).hits.length, 1);
  assert.equal(checkCollisions(run, log, 10, G, true).hits.length, 0);
  const pr = [{ id: 2, type: 'present', lane: 0, dist: 11.1, taken: false }];
  assert.equal(checkCollisions(run, pr, 10, G, false).collected.length, 0);
  assert.equal(checkCollisions(run, pr, 10, G, true).collected.length, 1);
});

test('co-op: team goal scales with players and assist', () => {
  const a = createRound({ players: [{}, {}], mode: 'coop' });
  const b = createRound({ players: [{ assist: true }, {}], mode: 'coop' });
  assert.equal(a.goal, CONFIG.coop.goalPerPlayer * 2);
  assert.ok(b.goal < a.goal);
});

test('co-op: team gift counts only if both collect it close together', () => {
  const round = createRound({ players: [{}, {}], mode: 'coop', seed: 4 });
  const ev = (i) => ({ sims: [[], []].map((_, k) => (k === i ? [{ type: 'gift', entity: { gid: 1 } }] : [])), round: [] });
  // Drive the pairing logic through update by stubbing sim.update.
  const stub = (list) => { round.sims.forEach((s, k) => { s.update = () => list[k] || []; }); };
  stub({ 0: [{ type: 'gift', entity: { gid: 1 } }], 1: [{ type: 'gift', entity: { gid: 1 } }] });
  let r = round.update(0.016, [{}, {}]);
  assert.ok(r.round.some((e) => e.type === 'team-gift'));
  assert.equal(round.giftBonus, CONFIG.coop.giftValue);
  // Only one collects: nothing.
  stub({ 0: [{ type: 'gift', entity: { gid: 2 } }] });
  r = round.update(0.016, [{}, {}]);
  assert.ok(!r.round.some((e) => e.type === 'team-gift'));
  // Partner collects far too late: no bonus.
  round.sims[1].time += 5; stub({ 1: [{ type: 'gift', entity: { gid: 2 } }] });
  r = round.update(0.016, [{}, {}]);
  assert.ok(!r.round.some((e) => e.type === 'team-gift'));
});

test('co-op: sack full fires once, play continues', () => {
  const round = createRound({ players: [{}, {}], mode: 'coop' });
  round.sims[0].presents = round.goal;
  let all = [];
  for (let i = 0; i < 3; i++) all = all.concat(round.update(0.016, [{}, {}]).round);
  assert.equal(all.filter((e) => e.type === 'sack-full').length, 1);
  assert.equal(round.over, false);
  assert.equal(round.sackBonus, CONFIG.coop.sackBonus);
});

test('co-op: snow angel revives a crashed partner, who is safe for a moment', () => {
  const round = createRound({ players: [{}, {}], mode: 'coop', seed: 2 });
  const [a, b] = round.sims;
  b.state = 'crashed'; b.runner.crash();
  const stub = () => { a.update = () => [{ type: 'angel', entity: {} }]; };
  stub();
  const r = round.update(0.016, [{}, {}]);
  assert.ok(r.round.some((e) => e.type === 'revive'));
  assert.equal(b.state, 'running');
  assert.ok(b.invincibleUntil > b.time);
});

test('versus: winner is highest score, not last standing; everyone gets an award', () => {
  const round = createRound({ players: [{}, {}], mode: 'versus', seed: 3 });
  const [a, b] = round.sims;
  a.points = 100; a.state = 'crashed'; a.runner.crash(); a.runner.jumps = 9; a.presents = 20;
  b.points = 10; b.dist = 400; b.state = 'crashed'; b.runner.crash(); b.stats.dodged = 12;
  const res = round.results();
  assert.deepEqual(res.winners, [0]);
  assert.ok(res.awards.every((x) => x.length > 0));
  assert.ok(res.awards[1].includes('Best dodger'));
});

test('both players get the same track seed', () => {
  const round = createRound({ players: [{}, {}], mode: 'versus', seed: 7 });
  const [a, b] = round.sims;
  a.update(0.5, { lane: 0 }); b.update(0.5, { lane: 0 });
  assert.deepEqual(a.entities.map((e) => [e.type, e.lane, e.dist]), b.entities.map((e) => [e.type, e.lane, e.dist]));
});

test('power-ups: shield absorbs one hit, double doubles presents, magnet pulls presents', () => {
  const cfg = { ...G, warmupSec: 0 };
  const sim = createPlayerSim({ seed: 1, cfg });
  sim.givePower('shield');
  sim.entities.push({ id: 'o', type: 'log', lane: 0, dist: 0.4, taken: false });
  const ev = sim.update(1 / 60, { lane: 0 });
  assert.ok(ev.some((e) => e.type === 'shield-break'));
  assert.equal(sim.state, 'running');
  assert.equal(sim.power, null);
  const d = createPlayerSim({ seed: 1, cfg }); d.givePower('double');
  d.entities.push({ id: 'p', type: 'present', lane: 0, dist: 0.2, taken: false });
  d.update(1 / 60, { lane: 0 });
  assert.equal(d.presents, 2);
  const m = createPlayerSim({ seed: 1, cfg }); m.givePower('magnet');
  m.entities.push({ id: 'q', type: 'present', lane: 1, dist: 3, taken: false });
  m.update(1 / 60, { lane: 0 });
  assert.equal(m.entities.find((e) => e.id === 'q').lane, 0);
});

test('sleigh: obstacles ignored, flap climbs, stars score, lands gently and safely', () => {
  const cfg = { ...G, warmupSec: 0 };
  const sim = createPlayerSim({ seed: 2, cfg });
  sim.givePower('sleigh');
  sim.entities.push({ id: 'o', type: 'reindeer', lane: 0, dist: 3, taken: false });
  let alt0 = null, climbed = false, ended = false;
  for (let i = 0; i < 60 * 14 && !ended; i++) {
    const ev = sim.update(1 / 60, { lane: 0, flap: i % 20 === 0 && i < 100 });
    if (i === 5) alt0 = sim.sleigh.alt;
    if (i === 60 && sim.sleigh.alt > alt0) climbed = true;
    if (ev.some((e) => e.type === 'sleigh-end')) ended = true;
    assert.equal(sim.state, 'running');
  }
  assert.ok(climbed && ended);
  assert.equal(sim.sleigh, null);
  assert.ok(sim.invincibleUntil > sim.time);
});
