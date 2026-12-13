// Per-player simulation and round rules. The hit rule is isolated in applyHit().
import { CONFIG } from '../config.js';
import { createRunner } from './runner.js';
import { createSpawner, mulberry32 } from './track.js';
import { checkCollisions } from './collisions.js';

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
  const sim = {
    runner: createRunner(cfg), entities: [], dist: 0, time: 0, presents: 0, points: 0,
    state: 'running', speedMul: assist ? cfg.assist.speedMul : 1, shield: 0, hearts: cfg.hearts, invincibleUntil: cfg.warmupSec,
    stats: { golden: 0 },
    get speed() { return speedAt(sim.dist, cfg) * sim.speedMul * (sim.runner.stumbleT > 0 ? cfg.stumbleSlow : 1); },
    get score() { return Math.round(sim.points + sim.dist * cfg.scoring.pointsPerMeter); },
    update(dt, input) {
      const events = [];
      if (sim.state !== 'running') { sim.runner.update(dt); return events; }
      sim.time += dt;
      sim.dist += sim.speed * dt;
      sim.runner.update(dt, input);
      if (input && input.jump && sim.runner.jumpT === 0) events.push({ type: 'jump' });
      spawner.fill(sim.entities, sim.dist);
      const { hits, collected } = checkCollisions(sim.runner, sim.entities, sim.dist, cfg);
      for (const e of collected) {
        e.taken = true;
        const gold = e.type === 'golden';
        sim.presents += 1; if (gold) sim.stats.golden++;
        sim.points += gold ? cfg.scoring.golden : cfg.scoring.present;
        events.push({ type: 'collect', entity: e, golden: gold });
      }
      if (hits.length && sim.time >= sim.invincibleUntil) {
        for (const e of hits) e.dead = true;
        events.push(applyHit(sim, cfg));
      }
      const cut = sim.dist - cfg.cleanupBehind;
      if (sim.entities.length && sim.entities[0].dist < cut) sim.entities = sim.entities.filter((e) => e.dist >= cut);
      return events;
    },
  };
  return sim;
}

// A round holds one sim per present player. Solo for now; co-op and versus build on this.
export function createRound({ players, seed = Date.now() % 100000, cfg = CONFIG.game }) {
  const sims = players.map((p, i) => createPlayerSim({ seed: seed + i * 17, assist: p.assist, cfg }));
  return {
    sims,
    elapsed: 0,
    get over() { return sims.every((s) => s.state === 'crashed'); },
    update(dt, inputs) {
      this.elapsed += dt;
      return sims.map((s, i) => s.update(dt, inputs[i]));
    },
    results() {
      return sims.map((s, i) => ({ index: i, score: s.score, presents: s.presents, distance: Math.round(s.dist), jumps: s.runner.jumps }));
    },
  };
}
