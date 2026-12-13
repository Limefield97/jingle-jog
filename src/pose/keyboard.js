// Keyboard fallback so the game can be tested without a camera.
// P1: A/D lanes, W jump, S duck. P2: arrow keys. Space or Enter = hands up.
export function createKeyboard() {
  const st = [0, 1].map(() => ({ lane: 0, ducking: false, jump: false, handsUp: false, flap: false, handsProgress: 0, active: false, at: -1e9 }));
  const map = { a: [0, 'left'], d: [0, 'right'], w: [0, 'jump'], s: [0, 'duck'], ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'jump'], ArrowDown: [1, 'duck'] };
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') { st.forEach((s) => { s.handsUp = true; }); e.preventDefault(); return; }
    if (e.key === 'f' || e.key === 'F') { st.forEach((s) => { s.flap = true; }); return; }
    const m = map[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!m) return;
    const [i, act] = m, s = st[i]; s.active = true; s.at = performance.now(); e.preventDefault();
    if (act === 'left') s.lane = Math.max(-1, s.lane - 1);
    else if (act === 'right') s.lane = Math.min(1, s.lane + 1);
    else if (act === 'jump') s.jump = true;
    else if (act === 'duck') s.ducking = true;
  });
  addEventListener('keyup', (e) => {
    if (e.key === 's' || e.key === 'S') st[0].ducking = false;
    if (e.key === 'ArrowDown') st[1].ducking = false;
  });
  return {
    lastAt(i) { return st[i].at; },
    // Returns per-slot state with one-shot events, then clears them.
    poll() {
      const out = st.map((s) => ({ ...s }));
      st.forEach((s) => { s.jump = false; s.handsUp = false; s.flap = false; });
      return out;
    },
  };
}
