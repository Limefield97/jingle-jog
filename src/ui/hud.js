// In-run HUD. One block per player over their half of the screen; large for 2-3 m viewing.
const el = () => document.getElementById('hud');

export function buildHud(n) {
  el().innerHTML = Array.from({ length: n }, (_, i) =>
    `<div class="hud-p" id="hud-${i}" style="left:${n === 1 ? 50 : i === 0 ? 25 : 75}%;transform:translateX(-50%)"><div class="big">0</div><div class="sub"></div></div>`).join('');
}

export function updateHud(sims, labels) {
  sims.forEach((s, i) => {
    const box = document.getElementById(`hud-${i}`); if (!box) return;
    box.classList.toggle('dead', s.state === 'crashed');
    box.children[0].textContent = `🎁 ${s.presents}`;
    box.children[1].textContent = `${labels[i]} · ${Math.round(s.dist)} m${s.state === 'crashed' ? ' · Oof!' : ''}`;
  });
}
