import { startCamera } from './pose/camera.js';
import { createTracker, onVideoFrames } from './pose/tracker.js';
import { createPlayers } from './pose/players.js';
import { createDebug } from './pose/debug.js';
import { createMeasurer, createCalibrator, createDetector, createHandsUp } from './pose/gestures.js';
import { createKeyboard } from './pose/keyboard.js';
import { showReady, showCalibration, hidePrompt } from './ui/screens.js';
import { CONFIG } from './config.js';

const video = document.getElementById('video');
const screen = document.getElementById('screen');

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
  if (retry) {
    const b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = retry; screen.appendChild(b);
  }
  screen.classList.add('show');
}
const hideScreen = () => screen.classList.remove('show');

async function boot() {
  showScreen('loading');
  try {
    await startCamera(video);
  } catch (e) {
    showScreen(e.kind || 'unknown', boot);
    return;
  }
  let tracker;
  try {
    tracker = await createTracker();
  } catch (e) {
    console.error(e);
    showScreen('unknown', boot);
    return;
  }
  hideScreen();

  const players = createPlayers();
  const debug = createDebug(document.getElementById('debug'), video);
  debug.setDelegate(tracker.delegate);
  const keyboard = createKeyboard();
  const recorder = createRecorder();

  // One context per slot (0 = left/P1, 1 = right/P2).
  const ctxs = [0, 1].map(() => ({ meas: createMeasurer(), cal: createCalibrator(), hands: createHandsUp(), det: null, calibration: null, jumpAt: -9, flapAt: -9, state: null }));
  let mode = 'ready';   // ready -> calibrating -> live
  let pending = [null, null];
  let tNow = 0;
  const gestureView = () => ctxs.map((c) => c.state && { ...c.state, cal: c.calibration, jumpFlash: tNow - c.jumpAt < 0.4, flapFlash: tNow - c.flapAt < 0.4 });

  function startCalibrating() {
    mode = 'calibrating';
    ctxs.forEach((c) => { c.cal.reset(); c.det = null; c.calibration = null; });
  }
  addEventListener('keydown', (e) => { if (e.key === 'c' || e.key === 'C') startCalibrating(); });

  onVideoFrames(video, (now) => {
    const t = now / 1000; tNow = t;
    const poses = tracker.detect(video, now);
    recorder.frame(poses, now);
    const view = players.update(poses, t);
    const kb = keyboard.poll();
    let anyHandsUp = kb.some((k) => k.handsUp);
    const handsProgress = [0, 0];

    view.forEach((p, i) => {
      const c = ctxs[i];
      const m = p.live ? c.meas.measure(p.landmarks, t) : null;
      if (!p.present) { c.meas.reset(); pending[i] = null; }
      const hu = c.hands.update(m, t);
      handsProgress[i] = hu.progress;
      if (hu.fire) anyHandsUp = true;

      if (mode === 'calibrating') {
        const r = c.cal.add(p.present && hu.progress === 0 ? m : null, t);
        pending[i] = p.present ? r.progress : null;
        if (r.done && !c.det) { c.calibration = r.calibration; c.det = createDetector(r.calibration); }
      }
      if (c.det && m) {
        const g = c.det.update(m, t);
        if (g.jump) c.jumpAt = t;
        if (g.flap) c.flapAt = t;
        c.state = g;
      } else if (!p.present) c.state = null;
    });

    if (mode === 'ready') {
      showReady(Math.max(...handsProgress));
      if (anyHandsUp) startCalibrating();
    } else if (mode === 'calibrating') {
      showCalibration(pending);
      const present = view.filter((p) => p.present).length;
      const allDone = present > 0 && view.every((p, i) => !p.present || ctxs[i].det);
      if (allDone || anyHandsUp && present === 0) { mode = 'live'; hidePrompt(); }
    }
    debug.draw(view, gestureView());
  });
}

// Press R to start/stop recording raw landmarks; stopping downloads a fixture for tests.
function createRecorder() {
  let frames = null;
  addEventListener('keydown', (e) => {
    if (e.key !== 'r' && e.key !== 'R') return;
    if (!frames) { frames = []; console.log('recording...'); return; }
    const blob = new Blob([JSON.stringify({ frames })], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `landmarks-${Date.now()}.json` });
    a.click(); frames = null; console.log('recording saved');
  });
  return { frame(poses, tMs) { if (frames) frames.push({ t: tMs, poses: poses.map((lm) => lm.map((p) => [+p.x.toFixed(4), +p.y.toFixed(4), +(p.visibility ?? 1).toFixed(2)])) }); } };
}

boot();
