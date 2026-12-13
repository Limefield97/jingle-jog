// Turns raw pose frames and the keyboard into one input object per player slot.
// Pose runs at camera rate; the game reads the latest state each render frame via consume(),
// and one-shot events (jump, flap, hands up) are latched until consumed so none are lost.
import { onVideoFrames } from './tracker.js';
import { createPlayers } from './players.js';
import { createMeasurer, createCalibrator, createDetector, createHandsUp } from './gestures.js';
import { createKeyboard } from './keyboard.js';

const KB_HOLD_MS = 4000;   // keyboard keeps control of a slot this long after the last key

export function createInput({ video, tracker, debug }) {
  const players = createPlayers();
  const keyboard = createKeyboard();
  const slots = [0, 1].map(() => ({
    meas: createMeasurer(), cal: createCalibrator(), hands: createHandsUp(), det: null, calibration: null,
    present: false, live: false, cursor: null, g: null, jumpAt: -9, flapAt: -9, handsProgress: 0,
    latch: { jump: false, flap: false, handsUp: false },
  }));
  let calibrating = false;
  let pending = [null, null];
  let tSec = 0;
  let view = [];

  function onFrame(nowMs) {
    const t = nowMs / 1000; tSec = t;
    const poses = tracker.detect(video, nowMs);
    view = players.update(poses, t);
    view.forEach((p, i) => {
      const s = slots[i];
      s.present = p.present; s.live = p.live;
      const m = p.live ? s.meas.measure(p.landmarks, t) : null;
      // Hand cursor for menus: the higher wrist, in mirrored normalized camera coords.
      s.cursor = null;
      if (p.live) {
        const w = [p.landmarks[15], p.landmarks[16]].filter((q) => (q.visibility ?? 1) > 0.4).sort((a, b) => a.y - b.y)[0];
        if (w) s.cursor = { x: 1 - w.x, y: w.y };
      }
      if (!p.present) { s.meas.reset(); s.det = null; s.g = null; s.calibration = null; pending[i] = null; }
      const hu = s.hands.update(m, t);
      s.handsProgress = hu.progress;
      if (hu.fire) s.latch.handsUp = true;
      if (calibrating) {
        const r = s.cal.add(p.present && hu.progress === 0 ? m : null, t);
        pending[i] = p.present ? r.progress : null;
        if (r.done && !s.det) { s.calibration = r.calibration; s.det = createDetector(r.calibration); }
      }
      if (s.det && m) {
        const g = s.det.update(m, t);
        if (g.jump) { s.latch.jump = true; s.jumpAt = t; }
        if (g.flap) { s.latch.flap = true; s.flapAt = t; }
        s.g = g;
      }
    });
    if (debug) debug.draw(view, gestureView());
  }

  const gestureView = () => slots.map((s) => s.g && { ...s.g, cal: s.calibration, jumpFlash: tSec - s.jumpAt < 0.4, flapFlash: tSec - s.flapAt < 0.4 });

  if (tracker) onVideoFrames(video, onFrame);

  return {
    hasPose: !!tracker,
    startCalibration() {
      calibrating = true; pending = [null, null];
      slots.forEach((s) => { s.cal.reset(); s.det = null; s.calibration = null; });
    },
    stopCalibration() { calibrating = false; },
    // [progress 0..1 or null when nobody is in that half]
    calibrationProgress() { return pending.map((p, i) => (slots[i].det ? 1 : p)); },
    // Calibration finishes when every person in frame is done (needs at least one).
    calibrationDone() {
      const present = slots.filter((s) => s.present);
      return present.length > 0 && present.every((s) => s.det);
    },
    // Which slots take part: people in frame, or whoever has used the keyboard.
    activeSlots() {
      const now = performance.now();
      return [0, 1].filter((i) => slots[i].present || now - keyboard.lastAt(i) < 60000);
    },
    // Latest control state for each slot. Clears one-shot events.
    consume() {
      const now = performance.now();
      const kb = keyboard.poll();
      return slots.map((s, i) => {
        const useKb = now - kb[i].at < KB_HOLD_MS;
        const pose = s.det && s.present ? s.g : null;
        const out = {
          lane: useKb || !pose ? kb[i].lane : pose.lane,
          ducking: useKb ? kb[i].ducking : (pose ? pose.ducking : false),
          jump: kb[i].jump || s.latch.jump,
          flap: kb[i].flap || s.latch.flap,
          handsUp: kb[i].handsUp || s.latch.handsUp,
          handsProgress: s.handsProgress,
          present: s.present,
          cursor: s.cursor,
        };
        s.latch.jump = s.latch.flap = s.latch.handsUp = false;
        return out;
      });
    },
    view: () => view,
  };
}
