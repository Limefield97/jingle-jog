// Sound hooks. Gameplay calls play(name); nothing is synthesized yet.
// Names: pickup, golden, jump, whoosh, bump, countdown, go, results, levelup.
// Register a handler with register(name, fn) to add real sounds without touching gameplay code.
const handlers = new Map();
let muted = false;

export const sfx = {
  register(name, fn) { handlers.set(name, fn); },
  play(name, opts) { if (!muted && handlers.has(name)) handlers.get(name)(opts); },
  setMuted(v) { muted = v; },
  get muted() { return muted; },
};
addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') muted = !muted; });
