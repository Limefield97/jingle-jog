import { startCamera } from './pose/camera.js';
import { createTracker } from './pose/tracker.js';
import { createDebug } from './pose/debug.js';
import { createInput } from './pose/input.js';
import { showReady, showCalibration, showSetup, showCountdown, showResults, hidePrompt } from './ui/screens.js';
import { buildHud, updateHud, banner } from './ui/hud.js';
import { createHover, screenFromCamera } from './ui/hover-select.js';
import { CONFIG } from './config.js';
import { createWorld } from './game/world.js';
import { createRound } from './game/modes.js';
import { submitScore } from './game/progress.js';
import { sfx } from './audio/sfx.js';

const video = document.getElementById('video');
const screen = document.getElementById('screen');
const twoPlayer = new URLSearchParams(location.search).has('2p');   // default is 1 player
const kbOnly = new URLSearchParams(location.search).has('kb');   // ?kb=1 plays without a camera

const MESSAGES = {
  denied: ['🚫📷', 'Camera is blocked', 'Click the camera icon in the address bar, choose Allow, then try again.'],
  missing: ['🔌📷', 'No camera found', 'Plug in a webcam, then try again.'],
  busy: ['📷❓', 'Camera is busy', 'Close other apps or tabs using the camera, then try again.'],
  insecure: ['🔒', 'Open from localhost', 'Start with npm start and open http://localhost:5173.'],
  unknown: ['😕', 'Something went wrong', 'Try again. If it keeps happening, reload the page.'],
  loading: ['⏳', 'Getting ready', 'Loading the body tracker...'],
};

function showScreen(kind, retry) {
  const [icon, title, text] = MESSAGES[kind] || MESSAGES.unknown;
  screen.innerHTML = `<div class="icon">${icon}</div><h1>${title}</h1><p>${text}</p>`;
  if (retry) { const b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = retry; screen.appendChild(b); }
  const k = document.createElement('p'); k.className = 'small'; k.innerHTML = 'No camera? <a href="?kb=1" style="color:#ffd34d">Play with the keyboard</a>';
  screen.appendChild(k);
  screen.classList.add('show');
}
const hideScreen = () => screen.classList.remove('show');

async function boot() {
  let tracker = null;
  if (!kbOnly) {
    showScreen('loading');
    try { await startCamera(video); } catch (e) { showScreen(e.kind || 'unknown', boot); return; }
    try { tracker = await createTracker(); } catch (e) { console.error(e); showScreen('unknown', boot); return; }
  } else document.body.classList.add('kbonly');
  hideScreen();

  const debug = tracker ? createDebug(document.getElementById('debug'), video) : null;
  if (debug) debug.setDelegate(tracker.delegate);
  const input = createInput({ video, tracker, debug, solo: !twoPlayer });
  const world = createWorld(document.getElementById('game'));
  const labels = ['P1', 'P2'];
  const settings = { mode: 'coop', assist: [false, false] };

  let mode = 'ready', modeT = 0;       // ready -> calibrating -> setup -> countdown -> run -> results
  let needSetup = true;
  let round = null, slots = [0], resultData = null, overAt = 0;
  const setMode = (m) => { mode = m; modeT = 0; };
  const anyHands = (inp) => inp.some((i) => i.handsUp);
  const maxHands = (inp) => Math.max(...inp.map((i) => i.handsProgress));
  const activeSlots = () => { const a = input.activeSlots(); return a.length ? a : [0]; };

  function beginCalibration() {
    document.body.classList.remove('playing');
    if (input.hasPose) { input.startCalibration(); setMode('calibrating'); } else afterCalibration();
  }
  function afterCalibration() { if (needSetup) { document.body.classList.remove('playing'); setMode('setup'); } else beginCountdown(); }
  function beginCountdown() { needSetup = false; startRound(); setMode('countdown'); }

  function startRound() {
    slots = activeSlots();
    round = createRound({ players: slots.map((s) => ({ assist: settings.assist[s] })), mode: settings.mode });
    world.build(slots.length);
    buildHud(slots.length, round.mode);
    document.body.classList.add('playing');
    if (debug) debug.setVisible(false);
    world.resize();
    resultData = null; overAt = 0;
  }

  function onSelect(id) {
    const [kind, val] = id.split(':');
    if (mode === 'setup') {
      if (kind === 'mode') settings.mode = val;
      else if (kind === 'assist') settings.assist[Number(val)] = !settings.assist[Number(val)];
    } else if (mode === 'results' && modeT > 2) {
      if (id === 'again') { hidePrompt(); beginCalibration(); }
      else if (id === 'setup') { needSetup = true; hidePrompt(); beginCalibration(); }
    }
  }
  const hover = createHover(onSelect);
  addEventListener('keydown', (e) => {
    if (mode !== 'setup') return;
    if (e.key === '1') settings.mode = 'coop'; else if (e.key === '2') settings.mode = 'versus';
    else if (e.key === '3') settings.assist[0] = !settings.assist[0]; else if (e.key === '4') settings.assist[1] = !settings.assist[1];
  });

  const cursorPoints = (inp) => inp.map((i) => (i.cursor ? screenFromCamera(video, i.cursor) : null));

  const gtext = document.getElementById('gtext'), jumpAt = [-1e9, -1e9];
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now; modeT += dt;
    const inp = input.consume();
    // Big readout of what the camera sees, so controls can be checked at a glance.
    inp.forEach((x, i) => { if (x.jump) jumpAt[i] = now; });
    gtext.textContent = (mode === 'run' || mode === 'countdown' || mode === 'setup') ? inp.map((x, i) => x.present
      ? `P${i + 1}  ${['◀ LEFT', '● MIDDLE', 'RIGHT ▶'][x.lane + 1]}${x.ducking ? '  ⬇ DUCK' : ''}${now - jumpAt[i] < 500 ? '  ⬆ JUMP' : ''}` : '').filter(Boolean).join('\n') : '';
    if (mode === 'setup' || mode === 'results') hover.update(cursorPoints(inp), dt); else hover.hide();

    if (mode === 'ready') {
      showReady(maxHands(inp));
      if (anyHands(inp)) beginCalibration();
    } else if (mode === 'calibrating') {
      showCalibration(input.calibrationProgress(), modeT > 6);
      if (input.calibrationDone() || (modeT > 1 && anyHands(inp) && !input.activeSlots().length)) { input.stopCalibration(); afterCalibration(); }
    } else if (mode === 'setup') {
      const players = activeSlots();
      showSetup({ players, mode: settings.mode, assist: settings.assist, kbOnly, handsProgress: modeT > 0.8 ? maxHands(inp) : 0 });
      if (modeT > 0.8 && anyHands(inp)) beginCountdown();
    } else if (mode === 'countdown') {
      const n = 3 - Math.floor(modeT / 0.9);
      showCountdown(n > 0 ? String(n) : 'Go!');
      if (n > 0 && Math.floor((modeT - dt) / 0.9) !== Math.floor(modeT / 0.9)) sfx.play('countdown');
      if (modeT > 3 * 0.9 + 0.5) { hidePrompt(); sfx.play('go'); setMode('run'); }
      world.render(round.sims, 0, { link: round.mode === 'coop' });
    } else if (mode === 'run') {
      const ev = round.update(dt, slots.map((s) => inp[s]));
      ev.sims.forEach((evs, i) => evs.forEach((e) => {
        if (e.type === 'collect') sfx.play(e.golden ? 'golden' : 'pickup');
        else if (e.type === 'gift') sfx.play('golden');
        else if (e.type === 'angel') sfx.play('levelup');
        else if (e.type === 'jump') sfx.play('jump');
        else if (e.type === 'crash') { sfx.play('bump'); world.burst(i, round.sims[i].runner.x, 0); }
      }));
      for (const e of ev.round) {
        if (e.type === 'team-gift') banner(`Team gift! +${CONFIG.coop.giftValue}`);
        else if (e.type === 'gift-spawn') banner('Team gift! Same lane!');
        else if (e.type === 'revive') banner(`${labels[slots[e.index]]} is back!`);
        else if (e.type === 'angel-spawn') banner('Grab the Snow Angel!');
        else if (e.type === 'sack-full') { banner('Sack full! 🎅'); world.confetti(); sfx.play('levelup'); }
      }
      updateHud(round, slots.map((s) => labels[s]), dt);
      world.render(round.sims, dt, { link: round.mode === 'coop' });
      if (round.over) { overAt += dt; if (overAt > 1.6) finishRound(); }
    } else if (mode === 'results') {
      showResults(resultData, modeT > 2 ? maxHands(inp) : null);
      world.render(round.sims, dt);
      if (modeT > 2 && anyHands(inp)) { hidePrompt(); beginCalibration(); }
    }
  }

  function finishRound() {
    const res = round.results();
    const players = res.players.map((r, i) => {
      const slot = slots[i];
      return { label: labels[slot], score: r.score, presents: r.presents, distance: r.distance,
        best: res.mode === 'solo' ? submitScore('solo', r.score) : res.mode === 'versus' ? submitScore(`versus.p${slot}`, r.score) : false,
        winner: res.mode === 'versus' && res.winners.includes(i), awards: res.mode === 'versus' ? res.awards[i] : null };
    });
    resultData = { mode: res.mode, players };
    if (res.mode === 'coop') resultData.team = { score: res.teamScore, presents: res.teamPresents, goal: res.goal, sackFull: res.sackFull, gifts: res.giftPairs, best: submitScore('coop', res.teamScore) };
    sfx.play('results');
    setMode('results');
  }

  requestAnimationFrame(frame);
}

boot();
