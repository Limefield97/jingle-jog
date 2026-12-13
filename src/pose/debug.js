// Debug overlay: mirrored skeletons, slot labels, half-frame divider, live stats. Toggle with D.
import { CONFIG } from '../config.js';
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[0,11],[0,12]];
const COLORS = { left: '#5ee1ff', right: '#ff8ad6' };

export function createDebug(canvas, video) {
  const ctx = canvas.getContext('2d');
  let visible = true;
  const stats = { fps: 0, frames: 0, t0: performance.now(), delegate: '' };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize); resize();
  addEventListener('keydown', (e) => { if (e.key === 'd' || e.key === 'D') visible = !visible; });

  // Map normalized camera coords into the video element's on-screen box (object-fit: contain, mirrored).
  function mapper(r) {
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const s = Math.min(r.width / vw, r.height / vh);
    const ox = r.left + (r.width - vw * s) / 2, oy = r.top + (r.height - vh * s) / 2;
    return (x, y) => [ox + (1 - x) * vw * s, oy + y * vh * s];
  }

  // Neutral and threshold lines per calibrated player, in the player's own units.
  function drawZones(map, players, gestures) {
    const G = CONFIG.gestures;
    gestures.forEach((g, i) => {
      const c = g && g.cal; if (!c) return;
      ctx.lineWidth = 2; ctx.strokeStyle = COLORS[players[i].slot]; ctx.fillStyle = COLORS[players[i].slot];
      const vline = (x, dash) => { const [sx] = map(1 - x, 0); ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, innerHeight); ctx.stroke(); };
      const hline = (y, dash) => { const [x0, sy] = map(1, y), [x1] = map(0, y); ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, sy); ctx.lineTo(x1, sy); ctx.stroke(); };
      ctx.globalAlpha = 0.6;
      vline(c.x, []); vline(c.x - G.laneEnter * c.shW, [4, 6]); vline(c.x + G.laneEnter * c.shW, [4, 6]);
      hline(c.y, []); hline(c.y - G.jumpRise * c.torso, [4, 6]); hline(c.y + G.duckHip * c.torso, [4, 6]);
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    });
  }

  return {
    setDelegate(d) { stats.delegate = d; },
    setVisible(v) { visible = v; },
    draw(players, gestures = []) {
      stats.frames++;
      const now = performance.now();
      if (now - stats.t0 >= 1000) { stats.fps = Math.round(stats.frames * 1000 / (now - stats.t0)); stats.frames = 0; stats.t0 = now; }
      const rect = video.getBoundingClientRect();
      const corner = rect.width < innerWidth * 0.9;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const map = mapper(rect);
      // 1P zone lines: three lanes by thirds of the frame, current lane tinted.
      if (gestures[0] && gestures[0].solo) {
        const [x1] = map(1 - 1 / 3, 0), [x2] = map(1 - 2 / 3, 0), lane = gestures[0].lane;
        const edges = [rect.left, x1, x2, rect.right].sort((a, b) => a - b);
        ctx.save();
        if (corner) { ctx.beginPath(); ctx.rect(rect.left, rect.top, rect.width, rect.height); ctx.clip(); }
        ctx.fillStyle = 'rgba(255,211,77,.22)'; ctx.fillRect(edges[lane + 1], rect.top, edges[lane + 2] - edges[lane + 1], rect.height);
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
        for (const x of [x1, x2]) { ctx.beginPath(); ctx.moveTo(x, rect.top); ctx.lineTo(x, rect.bottom); ctx.stroke(); }
        ctx.restore();
      }
      if (!corner && !visible) return;
      ctx.save();
      if (corner) { ctx.beginPath(); ctx.rect(rect.left, rect.top, rect.width, rect.height); ctx.clip(); }
      const cx = rect.left + rect.width / 2;
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, rect.top); ctx.lineTo(cx, rect.bottom); ctx.stroke(); ctx.setLineDash([]);
      const k = corner ? 0.35 : 1;
      for (const p of players) {
        if (!p.present || !p.landmarks) continue;
        const c = COLORS[p.slot];
        ctx.globalAlpha = p.live ? 1 : 0.4;
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 4 * Math.max(k, 0.6);
        const lm = p.landmarks;
        for (const [a, b] of BONES) {
          const [x1, y1] = map(lm[a].x, lm[a].y), [x2, y2] = map(lm[b].x, lm[b].y);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
          const [x, y] = map(lm[i].x, lm[i].y); ctx.beginPath(); ctx.arc(x, y, 5 * Math.max(k, 0.5), 0, 7); ctx.fill();
        }
        const [hx, hy] = map(1 - p.hip.x, p.hip.y);
        ctx.font = `bold ${Math.round(40 * Math.max(k, 0.45))}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText(p.id, hx, hy - 20 * k);
        ctx.globalAlpha = 1;
      }
      if (corner && !visible) { ctx.restore(); return; }
      drawZones(map, players, gestures);
      ctx.restore(); ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(10, 10, 330, 190);
      ctx.fillStyle = '#fff'; ctx.font = '16px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`pose fps: ${stats.fps}  (${stats.delegate})`, 20, 34);
      players.forEach((p, i) => {
        const g = gestures[i];
        ctx.fillText(`${p.id}: ${p.present ? (p.live ? 'tracking' : 'lost...') : 'absent'}`, 20, 56 + i * 70);
        if (g) {
          const flags = [g.ducking && 'DUCK', g.jumpFlash && 'JUMP', g.flapFlash && 'FLAP', g.handsUp && 'HANDS'].filter(Boolean).join(' ');
          ctx.fillText(`lane ${g.lane}  x ${g.relX.toFixed(2)}sw  up ${g.up.toFixed(2)}tl`, 20, 74 + i * 70);
          ctx.fillText(flags, 20, 92 + i * 70);
        }
      });
      ctx.restore();
    },
  };
}
