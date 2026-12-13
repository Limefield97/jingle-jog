// In-run HUD. Large text for 2-3 m viewing. Co-op shows one team bar; versus shows two bars.
const el = () => document.getElementById('hud');
let bannerT = 0;
const last = {};
const POW = { shield: '🛡️ Cocoa shield', magnet: '🧲 Magnet mitten', double: '✨ Double jingle', sleigh: '🛷 Sleigh ride!' };

export function buildHud(n, mode) {
  const pos = (i) => (n === 1 ? 50 : i === 0 ? 25 : 75);
  const players = Array.from({ length: n }, (_, i) =>
    `<div class="hud-p" id="hud-${i}" style="left:${pos(i)}%;transform:translateX(-50%)"><div class="big">0</div><div class="sub"></div><div class="pow"></div>${mode === 'versus' ? '<div class="hud-bar"><i></i></div>' : ''}</div>`).join('');
  const top = mode === 'coop' ? '<div id="hud-top"><div id="sack">Fill Santa\'s sack</div><div class="hud-bar"><i></i></div></div>' : '';
  el().innerHTML = `${players}${top}<div id="banner"></div>`;
}

export function banner(text) {
  const b = document.getElementById('banner'); if (!b) return;
  b.textContent = text; b.style.opacity = '1'; bannerT = 2.2;
}

export function updateHud(round, labels, dt) {
  const sims = round.sims;
  const top = Math.max(...sims.map((s) => s.score), 20);
  sims.forEach((s, i) => {
    const box = document.getElementById(`hud-${i}`); if (!box) return;
    box.classList.toggle('dead', s.state === 'crashed');
    const big = box.children[0], txt = `🎁 ${s.presents}`;
    if (last[i] !== s.presents) { big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); last[i] = s.presents; }
    big.textContent = txt;
    const pw = s.sleigh ? { type: 'sleigh', left: s.sleigh.t } : s.power;
    box.children[2].textContent = pw ? `${POW[pw.type]} ${Math.max(Math.ceil(pw.left), 0)}s` : '';
    box.children[1].textContent = `${labels[i]} · ${Math.round(s.dist)} m${s.state === 'crashed' ? ' · Oof!' : ''}`;
    if (round.mode === 'versus') box.querySelector('.hud-bar > i').style.width = `${Math.min(s.score / (top * 1.1), 1) * 100}%`;
  });
  if (round.mode === 'coop') {
    const full = round.teamPresents >= round.goal;
    document.getElementById('sack').textContent = full ? `Sack full! 🎅 ${round.teamPresents}` : `Fill Santa's sack: ${round.teamPresents} / ${round.goal}`;
    document.querySelector('#hud-top .hud-bar > i').style.width = `${Math.min(round.teamPresents / round.goal, 1) * 100}%`;
  }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) document.getElementById('banner').style.opacity = '0'; }
}
