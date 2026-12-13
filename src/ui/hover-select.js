// "Hold your hand over a button" selection. Buttons carry data-hover="id".
// Cursor positions come in as screen pixels from up to two players; mouse clicks also work.
import { CONFIG } from '../config.js';

// Camera frame -> viewport, same cover mapping as the full-screen video. c.x is already mirrored.
export function screenFromCamera(video, c) {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const s = Math.min(innerWidth / vw, innerHeight / vh);
  const ox = (innerWidth - vw * s) / 2, oy = (innerHeight - vh * s) / 2;
  return { x: ox + c.x * vw * s, y: oy + c.y * vh * s };
}

export function createHover(onSelect) {
  const hold = new Map();    // id -> {t, armed}
  const cursors = [0, 1].map((i) => {
    const d = document.createElement('div'); d.className = `mitten m${i}`; d.textContent = '🧤'; d.style.display = 'none';
    document.body.appendChild(d); return d;
  });
  addEventListener('pointerdown', (e) => { const el = e.target.closest && e.target.closest('[data-hover]'); if (el) onSelect(el.dataset.hover); });

  return {
    // points: array of {x,y} in screen px or null, one per slot.
    update(points, dt) {
      cursors.forEach((c, i) => {
        const p = points[i]; c.style.display = p ? 'block' : 'none';
        if (p) { c.style.left = `${p.x}px`; c.style.top = `${p.y}px`; }
      });
      const els = [...document.querySelectorAll('[data-hover]')];
      const live = new Set();
      for (const el of els) {
        const id = el.dataset.hover; live.add(id);
        const r = el.getBoundingClientRect();
        const inside = points.some((p) => p && p.x > r.left - 12 && p.x < r.right + 12 && p.y > r.top - 12 && p.y < r.bottom + 12);
        const st = hold.get(id) || { t: 0, armed: true };
        if (inside) {
          if (st.armed) { st.t += dt; if (st.t >= CONFIG.hover.holdSec) { st.armed = false; st.t = 0; onSelect(id); } }
        } else { st.t = 0; st.armed = true; }
        hold.set(id, st);
        el.style.setProperty('--fill', String(Math.min(st.t / CONFIG.hover.holdSec, 1)));
      }
      for (const id of [...hold.keys()]) if (!live.has(id)) hold.delete(id);
    },
    hide() { cursors.forEach((c) => { c.style.display = 'none'; }); },
  };
}
