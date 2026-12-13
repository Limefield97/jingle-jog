import { startCamera } from './pose/camera.js';
import { createTracker, onVideoFrames } from './pose/tracker.js';
import { createPlayers } from './pose/players.js';
import { createDebug } from './pose/debug.js';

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
  onVideoFrames(video, (now) => {
    const poses = tracker.detect(video, now);
    debug.draw(players.update(poses, now / 1000));
  });
}

boot();
