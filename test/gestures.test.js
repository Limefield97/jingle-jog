import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMeasurer, createCalibrator, createDetector } from '../src/pose/gestures.js';

const FPS = 30;
// Synthetic person: shoulder width 0.2, torso 0.3 (normalized coords). Mirrored x = 1 - raw x.
function body({ x = 0.5, dy = 0, shDy = null, wrists = 'down' } = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: 1 - x, y: 0.5, visibility: 0.95 }));
  const rx = 1 - x, hipY = 0.7 + dy, shY = 0.4 + (shDy ?? dy);
  lm[0] = { x: rx, y: shY - 0.1, visibility: 0.95 };
  lm[11] = { x: rx - 0.1, y: shY, visibility: 0.95 }; lm[12] = { x: rx + 0.1, y: shY, visibility: 0.95 };
  lm[23] = { x: rx - 0.05, y: hipY, visibility: 0.95 }; lm[24] = { x: rx + 0.05, y: hipY, visibility: 0.95 };
  const wy = wrists === 'up' ? lm[0].y - 0.15 : wrists === 'shoulder-high' ? shY - 0.12 : shY + 0.2;
  lm[15] = { x: rx - 0.15, y: wy, visibility: 0.95 }; lm[16] = { x: rx + 0.15, y: wy, visibility: 0.95 };
  return lm;
}

function setup() {
  const meas = createMeasurer(), cal = createCalibrator();
  let t = 0, c = null;
  while (!c) { const r = cal.add(meas.measure(body(), t), t); if (r.done) c = r.calibration; t += 1 / FPS; if (t > 10) throw new Error('no calibration'); }
  const det = createDetector(c);
  const run = (frames) => { // frames: array of body() args; returns array of results
    return frames.map((f) => { t += 1 / FPS; return det.update(meas.measure(body(f), t), t); });
  };
  return { c, det, run };
}
const rep = (n, f) => Array.from({ length: n }, (_, i) => (typeof f === 'function' ? f(i) : f));

test('calibration measures scale', () => {
  const { c } = setup();
  assert.ok(Math.abs(c.shW - 0.2) < 0.01);
  assert.ok(Math.abs(c.torso - 0.3) < 0.01);
});

test('standing still gives no events', () => {
  const { run } = setup();
  const r = run(rep(60, {}));
  assert.ok(r.every((s) => s.lane === 0 && !s.jump && !s.ducking && !s.handsUp && !s.flap));
});

test('lane is a position: step left and stay left, then back to middle', () => {
  const { run } = setup();
  let r = run(rep(30, (i) => ({ x: 0.5 - Math.min(i / 10, 1) * 0.25 })));
  assert.equal(r[r.length - 1].lane, -1);
  r = run(rep(30, { x: 0.5 - 0.25 }));
  assert.equal(r[r.length - 1].lane, -1);
  r = run(rep(30, (i) => ({ x: 0.25 + Math.min(i / 10, 1) * 0.25 })));
  assert.equal(r[r.length - 1].lane, 0);
});

test('jump fires once', () => {
  const { run } = setup();
  const r = run(rep(30, (i) => ({ dy: i < 15 ? -0.12 * Math.min(i / 4, 1) : -0.12 * Math.max(1 - (i - 15) / 6, 0) })));
  assert.equal(r.filter((s) => s.jump).length, 1);
});

test('stepping a lane with hip bob does not jump', () => {
  const { run } = setup();
  const r = run(rep(40, (i) => ({ x: 0.5 - Math.min(i / 10, 1) * 0.3, dy: -0.02 * Math.sin(i) })));
  assert.equal(r.filter((s) => s.jump).length, 0);
  assert.equal(r[r.length - 1].lane, -1);
});

test('squat holds duck, releases after minimum time', () => {
  const { run } = setup();
  let r = run(rep(20, { dy: 0.1, shDy: 0.12 }));
  assert.equal(r[r.length - 1].ducking, true);
  r = run(rep(30, {}));
  assert.equal(r[r.length - 1].ducking, false);
});

test('both hands up for 0.8s fires once', () => {
  const { run } = setup();
  const r = run(rep(60, { wrists: 'up' }));
  assert.equal(r.filter((s) => s.handsUp).length, 1);
  assert.ok(r[5].handsProgress < 1);
});

test('flap needs high then low', () => {
  const { run } = setup();
  const r = run([...rep(8, { wrists: 'shoulder-high' }), ...rep(8, { wrists: 'down' })]);
  assert.equal(r.filter((s) => s.flap).length, 1);
});

test('2P zones: lane comes from the third of the player\'s half, not from calibration', () => {
  const meas = createMeasurer(), cal = createCalibrator();
  let t = 0, c = null;
  while (!c) { const r = cal.add(meas.measure(body({ x: 0.75 }), t), t); if (r.done) c = r.calibration; t += 1 / FPS; }
  const det = createDetector(c, undefined, 1);   // right half: 0.5..1
  const lane = (x) => { let r; for (let i = 0; i < 15; i++) { t += 1 / FPS; r = det.update(meas.measure(body({ x }), t), t); } return r.lane; };
  assert.equal(lane(0.75), 0);
  assert.equal(lane(0.55), -1);
  assert.equal(lane(0.95), 1);
});
