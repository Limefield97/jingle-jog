// An original looping tune, sequenced in code. 16 bars in C major, three moods:
//   'menu'   slow and soft, no drums            'run'    bouncy, with a light beat
//   'sleigh' the jackpot: key change up a minor third, faster, extra sparkle arpeggio
//
//   const music = createMusic(ctx, destinationNode);
//   music.start('menu');  music.setMode('run');  music.setSpeed(1.2);  music.stop();
import { makeSynth, midiToHz } from './synth.js';

// Melody: 8 eighth-note slots per bar, MIDI numbers, null = rest.
const MELODY = [
  [72, null, 76, 79, null, 76, 74, 72], [69, null, 72, 76, null, 74, 72, 69],
  [69, 72, null, 77, 76, null, 72, 69], [67, 71, 74, null, 71, 67, null, null],
  [72, null, 76, 79, null, 84, 83, 79], [76, null, 79, 83, null, 79, 76, null],
  [77, null, 76, 72, null, 69, 72, 76], [74, null, 71, 67, null, 71, 74, null],
  [81, null, 77, null, 81, null, 84, 81], [79, null, 83, null, 79, null, 86, 83],
  [76, 79, 83, null, 81, 79, 76, null], [81, null, 76, 72, null, 76, 81, null],
  [77, null, 81, 84, null, 81, 77, null], [79, null, 74, 79, null, 83, 86, null],
  [84, null, 79, 76, 72, null, 76, 79], [74, null, 71, 67, 69, 71, 74, null],
];
// Chord root (MIDI, low) and quality per bar.
const CHORDS = [
  [48, 'M'], [45, 'm'], [53, 'M'], [55, 'M'], [48, 'M'], [52, 'm'], [53, 'M'], [55, 'M'],
  [53, 'M'], [55, 'M'], [52, 'm'], [45, 'm'], [53, 'M'], [55, 'M'], [48, 'M'], [55, 'M'],
];
const TRIAD = { M: [0, 4, 7], m: [0, 3, 7] };

export function createMusic(ctx, out) {
  const bus = ctx.createGain();
  bus.gain.value = 0.9;
  bus.connect(out);
  const s = makeSynth(ctx, bus);
  const { tone, noise, bell } = s;

  let mode = 'menu', speed = 1, step = 0, nextTime = 0, timer = null, keyShift = 0, keyTarget = 0;

  const bpmFor = () => ({ menu: 92, run: 126, sleigh: 138 }[mode] * Math.min(1.25, Math.max(0.8, speed)));

  /** Schedule one eighth-note step at time t. Exposed so tests can render offline. */
  function scheduleStep(t, stp, m = mode, shift = keyShift) {
    const bar = Math.floor(stp / 8) % 16, slot = stp % 8;
    const [root, q] = CHORDS[bar];
    const eighth = 60 / bpmFor() / 2;
    const soft = m === 'menu' ? 0.7 : 1;
    const lead = MELODY[bar][slot];
    if (lead != null) {
      const next = MELODY[bar][(slot + 1) % 8];
      const len = (next == null ? 1.8 : 1) * eighth;
      const f = midiToHz(lead + shift);
      tone('triangle', f, t, len + 0.1, { gain: 0.11 * soft, attack: 0.006 });
      bell(f * 2, t, { gain: 0.05 * soft, dur: 0.5 });
    }
    // bass: root and fifth, bouncy
    if (m !== 'menu' && (slot === 0 || slot === 4)) tone('triangle', midiToHz(root - 12 + shift), t, eighth * 1.8, { gain: 0.2 });
    if (m !== 'menu' && (slot === 3 || slot === 7)) tone('triangle', midiToHz(root - 5 + shift), t, eighth * 0.9, { gain: 0.13 });
    if (m === 'menu' && slot === 0) tone('triangle', midiToHz(root - 12 + shift), t, eighth * 6, { gain: 0.14, attack: 0.05 });
    // off-beat chord plucks
    if ((slot === 2 || slot === 6) && m !== 'menu') for (const iv of TRIAD[q]) tone('sine', midiToHz(root + 12 + iv + shift), t, eighth * 1.4, { gain: 0.05 });
    if (m === 'menu' && slot === 4) for (const iv of TRIAD[q]) tone('sine', midiToHz(root + 12 + iv + shift), t, eighth * 4, { gain: 0.04, attack: 0.04 });
    // drums, light
    if (m !== 'menu') {
      if (slot === 0 || slot === 4) tone('sine', 140, t, 0.14, { gain: 0.3, slideTo: 45 });
      if (slot === 2 || slot === 6) noise(t, 0.09, { type: 'bandpass', freq: 2200, q: 0.8, gain: 0.07 });
      noise(t, 0.05, { type: 'highpass', freq: 7000, gain: slot % 2 ? 0.035 : 0.05, q: 0.5 });
    } else if (slot % 4 === 0) {
      noise(t, 0.06, { type: 'highpass', freq: 7500, gain: 0.025 });
    }
    // sleigh mode: shimmer arpeggio over the top
    if (m === 'sleigh') bell(midiToHz(84 + shift + [0, TRIAD[q][1], 7, 12][slot % 4]), t, { gain: 0.04, dur: 0.35, bright: 1.5 });
  }

  function tick() {
    const ahead = ctx.currentTime + 0.18;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.03;
    while (nextTime < ahead) {
      if (step % 8 === 0) keyShift = keyTarget;     // key changes land on a bar line
      scheduleStep(nextTime, step);
      nextTime += 60 / bpmFor() / 2;
      step++;
    }
  }

  return {
    start(m = 'run') { this.stop(); mode = m; keyTarget = keyShift = m === 'sleigh' ? 3 : 0; step = 0; nextTime = ctx.currentTime + 0.05; tick(); timer = setInterval(tick, 40); },
    stop() { clearInterval(timer); timer = null; },
    /** Switch mood on the next bar. 'sleigh' also raises the key by 3 semitones. */
    setMode(m) { mode = m; keyTarget = m === 'sleigh' ? 3 : 0; },
    /** Tempo follows game speed: pass speed / startSpeed. Clamped to 0.8..1.25. */
    setSpeed(v) { speed = v; },
    setVolume(v) { bus.gain.value = v; },
    get playing() { return timer !== null; },
    scheduleStep, // test hook
    get stepSeconds() { return 60 / bpmFor() / 2; },
  };
}
