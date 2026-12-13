// Sound effects. Every sound is synthesized at the moment it plays.
//   const sfx = createSfx(ctx, destinationNode);
//   sfx.play('pickup', { combo: 3 });
// Names: see SFX_NAMES below. Pitches are in C major so everything sounds friendly together.
import { makeSynth, midiToHz } from './synth.js';

export const SFX_NAMES = [
  'pickup', 'golden', 'jump', 'land', 'duck', 'lane', 'crash', 'oof',
  'powerup', 'magnet', 'shield', 'shieldPop', 'double', 'sleighStart', 'sleighLand', 'flap', 'star',
  'tick', 'go', 'select', 'hover', 'back', 'levelup', 'reveal', 'cheer', 'newbest',
  'teamGift', 'sackFull', 'comeBack', 'angel',
];

const PENTA = [0, 2, 4, 7, 9];

export function createSfx(ctx, out) {
  const s = makeSynth(ctx, out);
  const { tone, noise, bell } = s;
  const hz = midiToHz;
  let bellsTimer = null;

  const sounds = {
    // collecting: a bright bell that climbs a pentatonic scale as the streak grows
    pickup: (t, { combo = 0 } = {}) => {
      const step = combo % 10, oct = Math.floor(step / 5);
      const n = 84 + PENTA[step % 5] + oct * 12 - 12;
      bell(hz(n), t, { gain: 0.15, dur: 0.55 });
      bell(hz(n + 7), t + 0.05, { gain: 0.07, dur: 0.4 });
    },
    golden: (t) => {
      [72, 76, 79, 84, 88, 91].forEach((n, i) => bell(hz(n + 12), t + i * 0.055, { gain: 0.14, dur: 0.9 }));
      noise(t, 0.6, { type: 'highpass', freq: 6000, gain: 0.05, q: 0.5 });
    },
    jump: (t) => {
      tone('triangle', 260, t, 0.22, { gain: 0.22, slideTo: 640, vibrato: 18 });
      tone('sine', 520, t + 0.03, 0.18, { gain: 0.08, slideTo: 1100 });
    },
    land: (t) => { tone('sine', 150, t, 0.14, { gain: 0.25, slideTo: 70 }); noise(t, 0.1, { type: 'lowpass', freq: 900, gain: 0.12 }); },
    duck: (t) => {
      noise(t, 0.22, { type: 'bandpass', freq: 1500, freqTo: 350, q: 1.2, gain: 0.16 });
      tone('sine', 330, t, 0.16, { gain: 0.1, slideTo: 170 });
    },
    lane: (t) => { noise(t, 0.17, { type: 'bandpass', freq: 500, freqTo: 2200, q: 0.9, gain: 0.7 }); },
    // the funny one: thump, then a slide-whistle fall
    crash: (t) => {
      tone('sine', 180, t, 0.3, { gain: 0.4, slideTo: 45 });
      noise(t, 0.28, { type: 'lowpass', freq: 1800, freqTo: 200, gain: 0.3 });
      tone('triangle', 900, t + 0.05, 0.55, { gain: 0.14, slideTo: 150, vibrato: 25 });
      [0.28, 0.4, 0.52].forEach((d, i) => tone('square', 330 - i * 50, t + d, 0.12, { gain: 0.05, lowpass: 900 }));
    },
    oof: (t) => {
      tone('sawtooth', 230, t, 0.28, { gain: 0.16, slideTo: 120, lowpass: 700 });
      tone('sawtooth', 235, t, 0.28, { gain: 0.12, slideTo: 125, lowpass: 700 });
    },
    powerup: (t) => { [72, 76, 79, 84].forEach((n, i) => { tone('triangle', hz(n), t + i * 0.07, 0.25, { gain: 0.16 }); bell(hz(n + 12), t + i * 0.07, { gain: 0.07, dur: 0.4 }); }); },
    magnet: (t) => {
      tone('sawtooth', 120, t, 0.5, { gain: 0.14, slideTo: 320, lowpass: 1200 });
      [0, 0.12, 0.24].forEach((d) => tone('square', 700 + d * 2000, t + d, 0.08, { gain: 0.05, slideTo: 1400 }));
    },
    shield: (t) => { tone('sine', 400, t, 0.3, { gain: 0.2, slideTo: 900 }); bell(hz(91), t + 0.15, { gain: 0.1, dur: 0.6 }); },
    shieldPop: (t) => {
      tone('sine', 1200, t, 0.12, { gain: 0.25, slideTo: 300 });
      noise(t, 0.2, { type: 'highpass', freq: 3000, gain: 0.18 });
      bell(hz(88), t + 0.05, { gain: 0.1, dur: 0.5 });
    },
    double: (t) => { bell(hz(79), t, { gain: 0.16 }); bell(hz(86), t + 0.12, { gain: 0.16 }); bell(hz(91), t + 0.24, { gain: 0.12 }); },
    sleighStart: (t) => {
      noise(t, 1.1, { type: 'bandpass', freq: 300, freqTo: 3000, q: 0.8, gain: 0.22, attack: 0.3 });
      for (let i = 0; i < 14; i++) bell(hz(79 + PENTA[i % 5] + Math.floor(i / 5) * 12), t + i * 0.07, { gain: 0.1, dur: 0.5 });
      tone('triangle', 130, t, 0.9, { gain: 0.2, slideTo: 520 });
    },
    sleighLand: (t) => {
      [91, 88, 84, 79, 76].forEach((n, i) => bell(hz(n), t + i * 0.09, { gain: 0.11, dur: 0.6 }));
      noise(t + 0.4, 0.25, { type: 'lowpass', freq: 800, gain: 0.2 });
    },
    flap: (t) => { noise(t, 0.14, { type: 'lowpass', freq: 500, freqTo: 180, gain: 0.25 }); tone('sine', 110, t, 0.12, { gain: 0.15, slideTo: 70 }); },
    star: (t, { combo = 0 } = {}) => { bell(hz(88 + PENTA[combo % 5]), t, { gain: 0.13, dur: 0.4 }); },
    tick: (t, { n = 3 } = {}) => { tone('triangle', n === 1 ? 523 : n === 2 ? 494 : 440, t, 0.18, { gain: 0.25 }); bell(hz(81 + (3 - n) * 2), t, { gain: 0.06, dur: 0.3 }); },
    go: (t) => { [72, 76, 79, 84].forEach((n) => tone('triangle', hz(n), t, 0.5, { gain: 0.15 })); bell(hz(96), t, { gain: 0.14, dur: 1 }); noise(t, 0.4, { type: 'highpass', freq: 5000, gain: 0.07 }); },
    select: (t) => { bell(hz(84), t, { gain: 0.14, dur: 0.4 }); bell(hz(91), t + 0.07, { gain: 0.14, dur: 0.5 }); },
    hover: (t) => { tone('sine', 880, t, 0.05, { gain: 0.07 }); },
    back: (t) => { bell(hz(79), t, { gain: 0.12, dur: 0.3 }); bell(hz(72), t + 0.07, { gain: 0.12, dur: 0.4 }); },
    levelup: (t) => {
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => { tone('triangle', hz(n), t + i * 0.09, 0.3, { gain: 0.14 }); bell(hz(n + 12), t + i * 0.09, { gain: 0.1, dur: 0.7 }); });
      [72, 76, 79, 84].forEach((n) => tone('triangle', hz(n), t + 0.7, 0.8, { gain: 0.12 }));
      noise(t + 0.7, 0.8, { type: 'highpass', freq: 6000, gain: 0.05 });
    },
    // a present opening: shaking, then a big chord
    reveal: (t) => {
      for (let i = 0; i < 10; i++) noise(t + i * 0.09, 0.07, { type: 'bandpass', freq: 4000 + (i % 2) * 900, gain: 0.1 + i * 0.012, q: 2 });
      tone('sine', 200, t, 0.9, { gain: 0.1, slideTo: 600 });
      const t2 = t + 1.0;
      noise(t2, 0.15, { type: 'lowpass', freq: 2000, gain: 0.25 });
      [60, 67, 72, 76, 79].forEach((n) => tone('triangle', hz(n), t2, 1.2, { gain: 0.1 }));
      [84, 88, 91, 96].forEach((n, i) => bell(hz(n), t2 + i * 0.06, { gain: 0.14, dur: 1.2 }));
    },
    cheer: (t) => {
      tone('triangle', 500, t, 0.35, { gain: 0.14, slideTo: 1000, vibrato: 12 });
      tone('triangle', 600, t + 0.1, 0.35, { gain: 0.12, slideTo: 1200, vibrato: 12 });
      [84, 88, 91].forEach((n, i) => bell(hz(n), t + 0.15 + i * 0.07, { gain: 0.1, dur: 0.6 }));
      noise(t, 0.5, { type: 'highpass', freq: 3500, gain: 0.07, attack: 0.1 });
    },
    newbest: (t) => { [79, 84, 88, 91, 96].forEach((n, i) => bell(hz(n), t + i * 0.08, { gain: 0.13, dur: 0.8 })); tone('triangle', hz(72), t, 0.8, { gain: 0.1 }); },
    teamGift: (t) => { bell(hz(84), t, { gain: 0.15, dur: 0.8 }); bell(hz(88), t + 0.001, { gain: 0.12, dur: 0.8 }); bell(hz(91), t + 0.12, { gain: 0.15, dur: 1 }); bell(hz(96), t + 0.12, { gain: 0.1, dur: 1 }); },
    sackFull: (t) => {
      [72, 76, 79, 84, 79, 84, 88, 91].forEach((n, i) => { tone('triangle', hz(n), t + i * 0.1, 0.3, { gain: 0.14 }); bell(hz(n + 12), t + i * 0.1, { gain: 0.1, dur: 0.6 }); });
      noise(t + 0.2, 1.2, { type: 'highpass', freq: 5000, gain: 0.07, attack: 0.3 });
    },
    comeBack: (t) => { bell(hz(76), t, { gain: 0.12, dur: 0.4 }); bell(hz(79), t + 0.1, { gain: 0.12, dur: 0.5 }); },
    angel: (t) => {
      [72, 79, 84, 88, 91, 96].forEach((n, i) => bell(hz(n), t + i * 0.1, { gain: 0.11, dur: 1.1 }));
      tone('sine', hz(60), t, 1.5, { gain: 0.1 }); tone('sine', hz(67), t, 1.5, { gain: 0.07 });
    },
  };

  /** Loop of sleigh bells for the flying bonus. */
  function startBells() {
    if (bellsTimer) return;
    const tick = () => {
      const t = ctx.currentTime + 0.02;
      for (let i = 0; i < 3; i++) bell(hz(96 + PENTA[Math.floor(Math.random() * 5)]), t + i * 0.045, { gain: 0.05, dur: 0.25, bright: 1.4 });
    };
    tick();
    bellsTimer = setInterval(tick, 160);
  }
  function stopBells() { clearInterval(bellsTimer); bellsTimer = null; }

  return {
    play(name, opts) {
      const f = sounds[name];
      if (!f) { console.warn('Unknown sfx', name); return; }
      f(ctx.currentTime + 0.01, opts);
    },
    /** For offline rendering and tests: schedule at an exact time. */
    playAt(name, t, opts) { sounds[name]?.(t, opts); },
    startBells, stopBells,
  };
}
