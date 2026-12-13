import { startCamera } from './pose/camera.js';
import { createTracker } from './pose/tracker.js';
import { createDebug } from './pose/debug.js';
import { createInput } from './pose/input.js';
import { showReady, showCalibration, showCountdown, showResults, hidePrompt } from './ui/screens.js';
import { buildHud, updateHud } from './ui/hud.js';
import { createWorld } from './game/world.js';
import { createRound } from './game/modes.js';
import { submitScore } from './game/progress.js';
import { sfx } from './audio/sfx.js';

const video = document.getElementById('video');
const screen = document.getElementById('screen');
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
  const input = createInput({ video, tracker, debug });
  const world = createWorld(document.getElementById('game'));
  const labels = ['P1', 'P2'];

  let mode = 'ready', modeT = 0;       // ready -> calibrating -> countdown -> run -> results
  let round = null, slots = [0], resultData = null, overAt = 0;
  const setMode = (m) => { mode = m; modeT = 0; };
  const anyHands = (inp) => inp.some((i) => i.handsUp);
  const maxHands = (inp) => Math.max(...inp.map((i) => i.handsProgress));

  function beginCalibration() {
    document.body.classList.remove('playing');
    if (input.hasPose) { input.startCalibration(); setMode('calibrating'); } else beginCountdown();
  }

  function beginCountdown() { startRound(); setMode('countdown'); }

  function startRound() {
    slots = input.activeSlots(); if (!slots.length) slots = [0];
    round = createRound({ players: slots.map(() => ({ assist: false })) });
    world.build(slots.length);
    buildHud(slots.length);
    document.body.classList.add('playing');
    if (debug) debug.setVisible(false);
    world.resize();
    resultData = null; overAt = 0;
  }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now; modeT += dt;
    const inp = input.consume();

    if (mode === 'ready') {
      showReady(maxHands(inp));
      if (anyHands(inp)) beginCalibration();
    } else if (mode === 'calibrating') {
      showCalibration(input.calibrationProgress());
      if (input.calibrationDone() || (modeT > 1 && anyHands(inp) && !input.activeSlots().length)) { input.stopCalibration(); beginCountdown(); }
    } else if (mode === 'countdown') {
      const n = 3 - Math.floor(modeT / 0.9);
      showCountdown(n > 0 ? String(n) : 'Go!');
      if (n > 0 && Math.floor((modeT - dt) / 0.9) !== Math.floor(modeT / 0.9)) sfx.play('countdown');
      if (modeT > 3 * 0.9 + 0.5) { hidePrompt(); sfx.play('go'); setMode('run'); }
      world.render(round.sims, 0);
    } else if (mode === 'run') {
      const events = round.update(dt, slots.map((s) => inp[s]));
      events.forEach((evs, i) => evs.forEach((e) => {
        if (e.type === 'collect') sfx.play(e.golden ? 'golden' : 'pickup');
        else if (e.type === 'jump') sfx.play('jump');
        else if (e.type === 'crash') { sfx.play('bump'); world.burst(i, round.sims[i].runner.x, 0); }
      }));
      updateHud(round.sims, slots.map((s) => labels[s]));
      world.render(round.sims, dt);
      if (round.over) { overAt += dt; if (overAt > 1.6) { finishRound(); } }
    } else if (mode === 'results') {
      showResults(resultData, modeT > 2 ? maxHands(inp) : null);
      world.render(round.sims, dt);
      if (modeT > 2 && anyHands(inp)) { hidePrompt(); beginCalibration(); }
    }
  }

  function finishRound() {
    const res = round.results();
    resultData = res.map((r, i) => ({ label: labels[slots[i]], score: r.score, presents: r.presents, distance: r.distance, best: submitScore('solo', r.score) }));
    sfx.play('results');
    setMode('results');
  }

  requestAnimationFrame(frame);
}

boot();
