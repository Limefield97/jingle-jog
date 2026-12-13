// Sound: thin wrapper over assets/audio. Browsers keep audio locked until a click or key press,
// so the first one unlocks it; calls before that are ignored.
import { createAudio } from '../../assets/manifest.js';

let audio = null, wantMusic = null, musicOn = false;

function ensure() {
  if (!audio) { try { audio = createAudio(); } catch { audio = null; } }
  return audio;
}
const running = () => audio && audio.ctx.state === 'running';

function applyMusic() {
  if (!running() || !wantMusic) return;
  if (!musicOn) { audio.music.start(wantMusic); musicOn = true; } else audio.music.setMode(wantMusic);
}

function unlock() {
  const a = ensure(); if (!a) return;
  a.resume().then(applyMusic).catch(() => {});
}
addEventListener('pointerdown', unlock);
addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') { const a = ensure(); if (a) a.toggleMute(); } else unlock(); });

export const sfx = {
  play(name, opts) { if (running()) audio.sfx.play(name, opts); },
  music(mode) { wantMusic = mode; applyMusic(); },
  setSpeed(ratio) { if (running() && musicOn) audio.music.setSpeed(ratio); },
  bells(on) { if (running()) { if (on) audio.sfx.startBells(); else audio.sfx.stopBells(); } },
  get unlocked() { return running(); },
};
