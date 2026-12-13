// Simple DOM overlays. Big icons and few words so a 6-year-old can follow.
const root = () => document.getElementById('prompt');

export function showPrompt(html) { const r = root(); r.innerHTML = html; r.classList.add('show'); }
export function hidePrompt() { root().classList.remove('show'); }

const ring = (p, label, color) => {
  const r = 54, c = 2 * Math.PI * r;
  return `<svg width="150" height="150" viewBox="0 0 150 150">
    <circle cx="75" cy="75" r="${r}" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.25)" stroke-width="12"/>
    <circle cx="75" cy="75" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 75 75)"/>
    <text x="75" y="88" text-anchor="middle" font-size="38" fill="#fff">${label}</text></svg>`;
};

export function showReady(handsProgress) {
  showPrompt(`<div class="center"><div class="big">🙌</div><h1>Raise both hands</h1>
    <p>Stand in your half, arms down.</p>${ring(handsProgress, '🙌', '#ffd34d')}
    <p class="small">Keyboard: Space</p></div>`);
}

// progress per slot: number 0..1, or null when nobody is in that half.
export function showCalibration(progress) {
  const half = (p, name, color) => `<div class="half">${p === null
    ? '<div class="big">👋</div><p>Step into the frame</p>'
    : `<h2>${name}</h2>${ring(p, p >= 1 ? '✔' : '🧍', color)}<p>Stand still, arms down</p>`}</div>`;
  showPrompt(`<div class="split">${half(progress[0], 'P1', '#5ee1ff')}${half(progress[1], 'P2', '#ff8ad6')}</div>`);
}

export function showCountdown(text) {
  showPrompt(`<div class="center clear"><div class="count">${text}</div></div>`);
}

// results: [{label, score, presents, distance, best}], again: hands-up progress 0..1 or null while locked.
export function showResults(results, againProgress) {
  const card = (r) => `<div class="card"><h2>${r.label}</h2><div class="score">${r.score}</div>
    <p>🎁 ${r.presents} presents</p><p>📏 ${r.distance} m</p>${r.best ? '<p class="best">New best! ⭐</p>' : ''}</div>`;
  showPrompt(`<div class="center"><h1>Nice run!</h1><div class="cards">${results.map(card).join('')}</div>
    ${againProgress === null ? '' : `<p>Raise both hands: <b>Again!</b></p>${ring(againProgress, '🙌', '#ffd34d')}`}
    <p class="small">Keyboard: Space</p></div>`);
}
