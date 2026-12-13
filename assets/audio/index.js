// One entry point for all sound. Create it after the first click or hand gesture,
// because browsers keep audio locked until the page has been interacted with.
//
//   import { createAudio } from '../assets/audio/index.js';
//   const audio = createAudio();
//   audio.resume();                       // call from a click / key / first hands-up
//   audio.sfx.play('pickup', { combo });
//   audio.music.start('menu');            // later: audio.music.setMode('run')
//   audio.toggleMute();                   // bind to the M key
import { createSfx, SFX_NAMES } from './sfx.js';
import { createMusic } from './music.js';

export { SFX_NAMES };

export function createAudio(ctx = new (window.AudioContext || window.webkitAudioContext)()) {
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 20; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp).connect(ctx.destination);
  const sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
  const musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);

  let volume = 0.8, muted = false;
  const apply = () => { master.gain.value = muted ? 0 : volume; };
  apply();

  return {
    ctx,
    sfx: createSfx(ctx, sfxBus),
    music: createMusic(ctx, musicBus),
    resume: () => (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()),
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); apply(); },
    getVolume: () => volume,
    setMuted(m) { muted = !!m; apply(); },
    toggleMute() { muted = !muted; apply(); return muted; },
    get muted() { return muted; },
  };
}
