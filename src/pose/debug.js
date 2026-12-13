// Debug overlay: mirrored skeletons, slot labels, half-frame divider, live stats. Toggle with D.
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
  addEventListener('keydown', (e) => { if (e.key === 'd' || e.key === 'D') { visible = !visible; if (!visible) ctx.clearRect(0, 0, innerWidth, innerHeight); } });

  // Map normalized camera coords to screen, matching object-fit: cover and the CSS mirror.
  function mapper() {
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const s = Math.max(innerWidth / vw, innerHeight / vh);
    const ox = (innerWidth - vw * s) / 2, oy = (innerHeight - vh * s) / 2;
    return (x, y) => [ox + (1 - x) * vw * s, oy + y * vh * s];
  }

  return {
    setDelegate(d) { stats.delegate = d; },
    draw(players) {
      stats.frames++;
      const now = performance.now();
      if (now - stats.t0 >= 1000) { stats.fps = Math.round(stats.frames * 1000 / (now - stats.t0)); stats.frames = 0; stats.t0 = now; }
      if (!visible) return;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(innerWidth / 2, 0); ctx.lineTo(innerWidth / 2, innerHeight); ctx.stroke(); ctx.setLineDash([]);
      const map = mapper();
      for (const p of players) {
        if (!p.present || !p.landmarks) continue;
        const c = COLORS[p.slot];
        ctx.globalAlpha = p.live ? 1 : 0.4;
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 4;
        const lm = p.landmarks;
        for (const [a, b] of BONES) {
          const [x1, y1] = map(lm[a].x, lm[a].y), [x2, y2] = map(lm[b].x, lm[b].y);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
          const [x, y] = map(lm[i].x, lm[i].y); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
        }
        const [hx, hy] = map(1 - p.hip.x, p.hip.y);
        ctx.font = 'bold 40px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(p.id, hx, hy - 20);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(10, 10, 230, 78);
      ctx.fillStyle = '#fff'; ctx.font = '16px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`pose fps: ${stats.fps}  (${stats.delegate})`, 20, 34);
      players.forEach((p, i) => ctx.fillText(`${p.id}: ${p.present ? (p.live ? 'tracking' : 'lost...') : 'absent'}`, 20, 56 + i * 20));
    },
  };
}
