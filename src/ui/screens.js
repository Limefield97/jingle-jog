// Simple DOM overlays. Big icons and few words so a 6-year-old can follow.
const root = () => document.getElementById('prompt');

let lastHtml = '';
export function showPrompt(html) { const r = root(); if (html !== lastHtml) { r.innerHTML = html; lastHtml = html; } r.classList.add('show'); }
export function hidePrompt() { root().classList.remove('show'); lastHtml = ''; }

const ring = (p, label, color) => {
  const r = 54, c = 2 * Math.PI * r;
  return `<svg width="150" height="150" viewBox="0 0 150 150">
    <circle cx="75" cy="75" r="${r}" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.25)" stroke-width="12"/>
    <circle cx="75" cy="75" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 75 75)"/>
    <text x="75" y="88" text-anchor="middle" font-size="38" fill="#fff">${label}</text></svg>`;
};

export function showReady(handsProgress, count = 1) {
  showPrompt(`<div class="center"><div class="big">🎄</div><h1>Jingle Jog</h1>
    <div class="row">${btn('players:1', '🧍 1 Player', count === 1)}${btn('players:2', '🧍🧍 2 Players', count === 2)}</div>
    <p>Hold a hand over a button, or raise both hands to go</p>${ring(handsProgress, '🙌', '#ff8fc2')}
    <p class="small">Keyboard: 1 or 2, then Space</p></div>`);
}

// progress per slot: number 0..1, or null when nobody is in that half.
export function showCalibration(progress, slow = false) {
  const half = (p, name, color) => `<div class="half">${p === null
    ? '<div class="big">👋</div><p>Step into the frame</p>'
    : `<h2>${name}</h2>${ring(p, p >= 1 ? '✔' : '🧍', color)}<p>${slow ? 'Step back so your whole body shows' : 'Stand still, arms down'}</p>`}</div>`;
  showPrompt(`<div class="split">${half(progress[0], 'P1', '#5ee1ff')}${half(progress[1], 'P2', '#ff8ad6')}</div>`);
}

export function showCountdown(text) {
  showPrompt(`<div class="center clear"><div class="count">${text}</div></div>`);
}

const btn = (id, html, on) => `<button class="hb${on ? ' sel' : ''}" data-hover="${id}"><span class="fill"></span><span class="lbl">${html}</span></button>`;

const EMOJI = { elf: '🧝', snowman: '⛄', penguin: '🐧', gingerbread: '🍪', polarbear: '🐻‍❄️', yeti: '🐾' };

// state: {players:[slot...], mode, assist:[bool,bool], avatars:[{avatar,color}], list: AVATAR_LIST, kbOnly, handsProgress}
export function showSetup(st) {
  const two = st.players.length === 2;
  const modeRow = two ? `<div class="row">${btn('mode:coop', '🤝 Co-op', st.mode === 'coop')}${btn('mode:versus', '⚔️ Versus', st.mode === 'versus')}</div>` : '';
  const cards = st.players.map((s) => {
    const cur = st.avatars[s], def = st.list.find((a) => a.id === cur.avatar);
    return `<div class="pcard"><h2>${two ? `P${s + 1}` : 'Pick your buddy'}</h2><div class="row wrap">${st.list.map((a) =>
      btn(`avatar:${s}:${a.id}`, `${EMOJI[a.id] || '🎁'}<small>${a.name}</small>`, a.id === cur.avatar)).join('')}</div>
      <div class="row">${btn(`color:${s}`, `<span class="dot" style="background:${def.colors[cur.color]}"></span> Color`)}${btn(`assist:${s}`, `❄️ Helper ${st.assist[s] ? 'ON' : 'off'}`, st.assist[s])}</div></div>`;
  }).join('');
  showPrompt(`<div class="center"><h1>${two ? 'Pick your game' : 'Ready?'}</h1>${modeRow}<div class="row">${cards}</div>
    <p>Raise both hands to start</p>${ring(st.handsProgress, '🙌', '#ff8fc2')}
    <p class="small">${st.kbOnly ? 'Keyboard: P1 A/D/W/S, P2 arrows, 3/4 helper, Space starts' : 'Hold a hand over a button to pick it'}</p></div>`);
}

// data: {mode, players:[{label, score, presents, distance, best, winner, awards}], team:{score, presents, goal, sackFull, gifts, best}}
export function showResults(data, againProgress) {
  const card = (r) => `<div class="card${r.winner ? ' win' : ''}"><h2>${r.winner ? '👑 ' : ''}${r.label}</h2><div class="score">${r.score}</div>
    <p>🎁 ${r.presents} presents</p><p>📏 ${r.distance} m</p>${r.awards ? `<p class="award">${r.awards.join('<br>')}</p>` : ''}${r.best ? '<p class="best">New best! ⭐</p>' : ''}</div>`;
  let head = 'Nice run!';
  let team = '';
  if (data.mode === 'coop') {
    head = data.team.sackFull ? 'Sack full! 🎅' : 'Nice teamwork!';
    team = `<p class="team">Team: ${data.team.presents} / ${data.team.goal} presents · ${data.team.score} points${data.team.gifts ? ` · ${data.team.gifts} team gifts` : ''}${data.team.best ? ' · <span class="best">New best! ⭐</span>' : ''}</p>`;
  } else if (data.mode === 'versus') head = data.players.filter((p) => p.winner).map((p) => p.label).join(' & ') + ' wins!';
  showPrompt(`<div class="center"><h1>${head}</h1>${team}<div class="cards">${data.players.map(card).join('')}</div>
    <div class="row">${againProgress === null ? '' : btn('again', '🙌 Again!')}${againProgress === null ? '' : btn('setup', '⚙️ Change')}</div>
    ${againProgress === null ? '' : `${ring(againProgress, '🙌', '#ffd34d')}`}<p class="small">Keyboard: Space = again</p></div>`);
}
