// Per-player simulation and round rules (solo, co-op, versus). The hit rule is isolated in applyHit().
import { CONFIG } from '../config.js';
import { createRunner } from './runner.js';
import { createSpawner, mulberry32 } from './track.js';
import { checkCollisions, OBSTACLES, POWERS } from './collisions.js';

export function speedAt(dist, cfg = CONFIG.game) {
  return cfg.startSpeed + (cfg.maxSpeed - cfg.startSpeed) * (1 - Math.exp(-3 * dist / cfg.rampDistance));
}

// Hit rule switch: 'end' (default), 'stumble', 'hearts'. Returns an event.
export function applyHit(sim, cfg = CONFIG.game) {
  if (sim.power && sim.power.type === 'shield') { sim.power = null; sim.invincibleUntil = sim.time + 0.8; return { type: 'shield-break' }; }
  if (cfg.hitRule === 'stumble') { sim.runner.stumbleT = cfg.stumbleSec; sim.invincibleUntil = sim.time + cfg.stumbleSec; return { type: 'stumble' }; }
  if (cfg.hitRule === 'hearts') {
    sim.hearts -= 1; sim.invincibleUntil = sim.time + cfg.stumbleSec; sim.runner.stumbleT = cfg.stumbleSec;
    if (sim.hearts > 0) return { type: 'stumble' };
  }
  sim.state = 'crashed'; sim.runner.crash();
  return { type: 'crash' };
}

export function createPlayerSim({ seed = 1, assist = false, cfg = CONFIG.game } = {}) {
  const spawner = createSpawner(mulberry32(seed), cfg);
  const P = cfg.power || CONFIG.power;
  const prng = mulberry32(seed + 5);
  let extra = 0, nextPowerDist = P.firstDist;
  const pickPower = () => {
    let r = prng() * Object.values(P.weights).reduce((a, w) => a + w, 0);
    for (const [k, w] of Object.entries(P.weights)) { r -= w; if (r <= 0) return k; }
    return 'shield';
  };
  const sim = {
    runner: createRunner(cfg), entities: [], dist: 0, time: 0, presents: 0, points: 0, stars: 0,
    state: 'running', assist, speedMul: assist ? cfg.assist.speedMul : 1, power: null, sleigh: null, hearts: cfg.hearts, invincibleUntil: cfg.warmupSec,
    stats: { golden: 0, dodged: 0 },
    get speed() { return speedAt(sim.dist, cfg) * sim.speedMul * (sim.runner.stumbleT > 0 ? cfg.stumbleSlow : 1); },
    get score() { return Math.round(sim.points + sim.dist * cfg.scoring.pointsPerMeter); },
    // Put a special entity (team gift, snow angel, power-up) on this track.
    spawn(type, lane, dist, extraProps = {}) { sim.entities.push({ id: `x${++extra}`, type, lane, dist, air: false, taken: false, ...extraProps }); },
    // True when no obstacle sits in this lane near `dist`.
    laneFree(lane, dist, margin = 5) {
      return !sim.entities.some((e) => OBSTACLES.has(e.type) && e.lane === lane && Math.abs(e.dist - dist) < margin);
    },
    givePower(type) {
      if (type === 'sleigh') { sim.power = null; sim.runner.jumpT = -1; sim.sleigh = { phase: 'fly', t: P.sleighSec, alt: 0.6, vy: 3, spawnDist: sim.dist + 25, k: 0 }; return; }
      sim.power = { type, left: type === 'shield' ? P.shieldSec : P.sec };
    },
    // Bring a crashed runner back with a short invincible spell and a cleared path.
    revive(invincibleSec) {
      if (sim.state !== 'crashed') return false;
      sim.state = 'running'; const r = sim.runner;
      r.crashed = false; r.crashT = 0; r.jumpT = -1; r.y = 0; r.stumbleT = 0;
      sim.invincibleUntil = sim.time + invincibleSec;
      for (const e of sim.entities) if (OBSTACLES.has(e.type) && e.dist > sim.dist - 2 && e.dist < sim.dist + 14) e.dead = true;
      return true;
    },
    update(dt, input) {
      const events = [];
      if (sim.state !== 'running') { sim.runner.update(dt); return events; }
      sim.time += dt;
      sim.dist += sim.speed * dt;
      const S = sim.sleigh;
      sim.runner.update(dt, S ? { lane: input && input.lane } : input);
      if (!S && input && input.jump && sim.runner.jumpT === 0) events.push({ type: 'jump' });
      spawner.fill(sim.entities, sim.dist);
      if (sim.power) { sim.power.left -= dt; if (sim.power.left <= 0) sim.power = null; }
      // Power-ups appear every so often, in a free lane.
      if (!S && sim.dist >= nextPowerDist) {
        const type = pickPower(), d = sim.dist + 60, lane = [0, -1, 1].find((l) => sim.laneFree(l, d, 4));
        if (lane !== undefined) { sim.spawn(type, lane, d); nextPowerDist = sim.dist + P.gapMin + prng() * P.gapRand; } else nextPowerDist = sim.dist + 5;
      }
      if (S) {
        sleighStep(S, dt, input, events);
      } else {
        const magnet = !!(sim.power && sim.power.type === 'magnet');
        if (magnet) for (const e of sim.entities) if ((e.type === 'present' || e.type === 'golden') && !e.taken && e.dist > sim.dist - 1 && e.dist < sim.dist + P.magnetRange) e.lane = sim.runner.lane;
        const { hits, collected } = checkCollisions(sim.runner, sim.entities, sim.dist, cfg, sim.assist, magnet);
        const mult = sim.power && sim.power.type === 'double' ? 2 : 1;
        for (const e of collected) {
          e.taken = true;
          if (e.type === 'gift' || e.type === 'angel') { events.push({ type: e.type, entity: e }); continue; }
          if (POWERS.has(e.type)) { sim.givePower(e.type); events.push({ type: 'power', power: e.type, entity: e }); continue; }
          const gold = e.type === 'golden';
          sim.presents += mult; if (gold) sim.stats.golden++;
          sim.points += (gold ? cfg.scoring.golden : cfg.scoring.present) * mult;
          events.push({ type: 'collect', entity: e, golden: gold });
        }
        if (hits.length && sim.time >= sim.invincibleUntil) {
          for (const e of hits) e.dead = true;
          events.push(applyHit(sim, cfg));
        }
      }
      for (const e of sim.entities) {
        if (!e.counted && !e.dead && OBSTACLES.has(e.type) && e.dist < sim.dist - 1) { e.counted = true; sim.stats.dodged++; }
      }
      const cut = sim.dist - cfg.cleanupBehind;
      if (sim.entities.length && sim.entities[0].dist < cut) sim.entities = sim.entities.filter((e) => e.dist >= cut);
      return events;
    },
  };

  // Sleigh ride: fly over the track, flap to climb, collect stars, then land gently.
  function sleighStep(S, dt, input, events) {
    const r = sim.runner;
    if (S.phase === 'fly') {
      S.t -= dt;
      S.vy -= P.sleighGravity * dt;
      if (input && input.flap) S.vy = Math.min(S.vy + P.flapImpulse, 6);
      S.vy = Math.max(S.vy, -2.5);
      S.alt = Math.min(Math.max(S.alt + S.vy * dt, P.minAlt), P.maxAlt);
      if (S.alt >= P.maxAlt && S.vy > 0) S.vy = 0;
      while (S.spawnDist < sim.dist + 40) {
        const k = S.k++;
        sim.spawn('star', [-1, -1, 0, 1, 1, 0][k % 6], S.spawnDist, { alt: 2.4 + 1.4 * Math.sin(k * 0.55) });
        S.spawnDist += P.starEvery;
      }
      if (S.t <= 0) { S.phase = 'land'; sim.invincibleUntil = sim.time + 3; }
    } else {
      S.alt = Math.max(S.alt - P.landSpeed * dt, 0);
      if (S.alt <= 0) {
        sim.sleigh = null; r.y = 0; sim.invincibleUntil = sim.time + 1;
        for (const e of sim.entities) if (OBSTACLES.has(e.type) && e.dist < sim.dist + 14) e.dead = true;
        events.push({ type: 'sleigh-end' });
      }
    }
    r.y = S.alt;
    if (S.phase === 'fly') {
      for (const e of sim.entities) {
        if (e.type !== 'star' || e.taken) continue;
        if (Math.abs(e.dist - sim.dist) < 1.2 && Math.abs(e.lane * cfg.laneWidth - r.x) < cfg.laneWidth * 0.45 && Math.abs(e.alt - S.alt) < 1.5) {
          e.taken = true; sim.stars++; sim.presents++; sim.points += P.starPoints; events.push({ type: 'star', entity: e });
        }
      }
    }
  }
  return sim;
}

const shuffle = (a, rng) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// A round holds one sim per player. mode: 'coop' (default for 2) or 'versus'; one player is 'solo'.
// Both players get the same track seed so versus is fair and co-op gifts line up.
export function createRound({ players, mode = 'coop', seed = Date.now() % 100000, cfg = CONFIG.game }) {
  const C = cfg.coop || CONFIG.coop;
  const n = players.length;
  const effMode = n < 2 ? 'solo' : mode;
  const sims = players.map((p) => createPlayerSim({ seed, assist: p.assist, cfg }));
  const rng = mulberry32(seed + 99);
  const pendingGifts = new Map();
  let nextGiftAt = C.firstGiftSec, nextAngelAt = C.angelEvery, giftId = 0;

  const round = {
    mode: effMode, sims, elapsed: 0, giftPairs: 0, giftBonus: 0, sackFull: false, sackBonus: 0,
    get goal() { return Math.round(C.goalPerPlayer * sims.reduce((a, s) => a + (s.assist ? 0.8 : 1), 0)); },
    get teamPresents() { return sims.reduce((a, s) => a + s.presents, 0) + round.giftBonus; },
    get teamScore() { return sims.reduce((a, s) => a + s.score, 0) + round.giftBonus * cfg.scoring.present + round.sackBonus; },
    get over() { return sims.every((s) => s.state === 'crashed'); },
    // Returns per-sim events plus round-level events: {type:'team-gift'|'sack-full'|'revive', ...}.
    update(dt, inputs) {
      round.elapsed += dt;
      const events = sims.map((s, i) => s.update(dt, inputs[i]));
      const roundEvents = [];
      if (effMode === 'coop') {
        events.forEach((evs, i) => evs.forEach((e) => {
          if (e.type === 'gift') {
            const g = pendingGifts.get(e.entity.gid) || {}; g[i] = sims[i].time; pendingGifts.set(e.entity.gid, g);
            if (Object.keys(g).length === n) {
              const times = Object.values(g);
              if (Math.max(...times) - Math.min(...times) <= C.giftWindow) {
                round.giftPairs++; round.giftBonus += C.giftValue; roundEvents.push({ type: 'team-gift' });
              }
              pendingGifts.delete(e.entity.gid);
            } else roundEvents.push({ type: 'gift-half', index: i });
          } else if (e.type === 'angel') {
            sims.forEach((s, j) => { if (j !== i && s.revive(C.reviveInvincibleSec)) roundEvents.push({ type: 'revive', index: j }); });
          }
        }));
        const alive = sims.filter((s) => s.state === 'running' && s.time > cfg.warmupSec);
        // Team Gift: same lane in both tracks, arriving at about the same time.
        if (round.elapsed >= nextGiftAt && sims.every((s) => s.state === 'running')) {
          const lane = shuffle([-1, 0, 1], rng).find((l) => sims.every((s) => s.laneFree(l, s.dist + s.speed * C.giftLeadSec, 4)));
          if (lane === undefined) nextGiftAt = round.elapsed + 0.5;
          else { const gid = ++giftId; sims.forEach((s) => s.spawn('gift', lane, s.dist + s.speed * C.giftLeadSec, { gid })); nextGiftAt = round.elapsed + C.giftEvery; roundEvents.push({ type: 'gift-spawn' }); }
        }
        // Snow Angel: only when one is down and the other is still running.
        if (alive.length === 1 && sims.some((s) => s.state === 'crashed') && round.elapsed >= nextAngelAt) {
          const s = alive[0], d = s.dist + s.speed * 4;
          const lane = shuffle([-1, 0, 1], rng).find((l) => s.laneFree(l, d, 4));
          if (lane === undefined) nextAngelAt = round.elapsed + 0.5;
          else { s.spawn('angel', lane, d); nextAngelAt = round.elapsed + C.angelEvery; roundEvents.push({ type: 'angel-spawn', index: sims.indexOf(s) }); }
        } else if (alive.length !== 1) nextAngelAt = Math.max(nextAngelAt, round.elapsed + 3);
        if (!round.sackFull && round.teamPresents >= round.goal) { round.sackFull = true; round.sackBonus = C.sackBonus; roundEvents.push({ type: 'sack-full' }); }
      }
      return { sims: events, round: roundEvents };
    },
    results() {
      const players = sims.map((s, i) => ({ index: i, score: s.score, presents: s.presents, distance: Math.round(s.dist), jumps: s.runner.jumps, dodged: s.stats.dodged, golden: s.stats.golden }));
      const out = { mode: effMode, players };
      if (effMode === 'coop') Object.assign(out, { teamScore: round.teamScore, teamPresents: round.teamPresents, goal: round.goal, sackFull: round.sackFull, giftPairs: round.giftPairs });
      if (effMode === 'versus') {
        const top = Math.max(...players.map((p) => p.score));
        out.winners = players.filter((p) => p.score === top).map((p) => p.index);
        const best = (key) => { const m = Math.max(...players.map((p) => p[key])); return m > 0 ? players.filter((p) => p[key] === m).map((p) => p.index) : []; };
        const awards = players.map(() => []);
        [['presents', 'Most presents'], ['dodged', 'Best dodger'], ['jumps', 'Most jumps']].forEach(([k, label]) => best(k).forEach((i) => awards[i].push(label)));
        out.awards = awards.map((a) => (a.length ? a : ['Great effort!']));
      }
      return out;
    },
  };
  return round;
}
