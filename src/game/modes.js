// Per-player simulation and round rules (solo, co-op, versus). The hit rule is isolated in applyHit().
import { CONFIG } from '../config.js';
import { createRunner } from './runner.js';
import { createSpawner, mulberry32 } from './track.js';
import { checkCollisions, OBSTACLES } from './collisions.js';

export function speedAt(dist, cfg = CONFIG.game) {
  return cfg.startSpeed + (cfg.maxSpeed - cfg.startSpeed) * (1 - Math.exp(-3 * dist / cfg.rampDistance));
}

// Hit rule switch: 'end' (default), 'stumble', 'hearts'. Returns an event.
export function applyHit(sim, cfg = CONFIG.game) {
  if (sim.shield > 0) { sim.shield = 0; return { type: 'shield-break' }; }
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
  let extra = 0;
  const sim = {
    runner: createRunner(cfg), entities: [], dist: 0, time: 0, presents: 0, points: 0,
    state: 'running', assist, speedMul: assist ? cfg.assist.speedMul : 1, shield: 0, hearts: cfg.hearts, invincibleUntil: cfg.warmupSec,
    stats: { golden: 0, dodged: 0 },
    get speed() { return speedAt(sim.dist, cfg) * sim.speedMul * (sim.runner.stumbleT > 0 ? cfg.stumbleSlow : 1); },
    get score() { return Math.round(sim.points + sim.dist * cfg.scoring.pointsPerMeter); },
    // Put a special entity (team gift, snow angel) on this track.
    spawn(type, lane, dist, extraProps = {}) { sim.entities.push({ id: `x${++extra}`, type, lane, dist, air: false, taken: false, ...extraProps }); },
    // True when no obstacle sits in this lane near `dist`.
    laneFree(lane, dist, margin = 5) {
      return !sim.entities.some((e) => OBSTACLES.has(e.type) && e.lane === lane && Math.abs(e.dist - dist) < margin);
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
      sim.runner.update(dt, input);
      if (input && input.jump && sim.runner.jumpT === 0) events.push({ type: 'jump' });
      spawner.fill(sim.entities, sim.dist);
      const { hits, collected } = checkCollisions(sim.runner, sim.entities, sim.dist, cfg, sim.assist);
      for (const e of collected) {
        e.taken = true;
        if (e.type === 'gift' || e.type === 'angel') { events.push({ type: e.type, entity: e }); continue; }
        const gold = e.type === 'golden';
        sim.presents += 1; if (gold) sim.stats.golden++;
        sim.points += gold ? cfg.scoring.golden : cfg.scoring.present;
        events.push({ type: 'collect', entity: e, golden: gold });
      }
      if (hits.length && sim.time >= sim.invincibleUntil) {
        for (const e of hits) e.dead = true;
        events.push(applyHit(sim, cfg));
      }
      for (const e of sim.entities) {
        if (!e.counted && !e.dead && OBSTACLES.has(e.type) && e.dist < sim.dist - 1) { e.counted = true; sim.stats.dodged++; }
      }
      const cut = sim.dist - cfg.cleanupBehind;
      if (sim.entities.length && sim.entities[0].dist < cut) sim.entities = sim.entities.filter((e) => e.dist >= cut);
      return events;
    },
  };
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
