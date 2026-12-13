import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayers } from '../src/pose/players.js';

// Build a fake pose with hips centered at screen-x (mirrored) = mx.
function pose(mx, vis = 0.9) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }));
  const x = 1 - mx; // unmirrored
  lm[11] = { x: x - 0.05, y: 0.3, visibility: vis }; lm[12] = { x: x + 0.05, y: 0.3, visibility: vis };
  lm[23] = { x: x - 0.04, y: 0.6, visibility: vis }; lm[24] = { x: x + 0.04, y: 0.6, visibility: vis };
  return lm;
}
const by = (r, id) => r.find((p) => p.id === id);

test('two people go to their halves', () => {
  const p = createPlayers();
  const r = p.update([pose(0.7), pose(0.3)], 0);
  assert.ok(Math.abs(by(r, 'P1').hip.x - 0.3) < 1e-9);
  assert.ok(Math.abs(by(r, 'P2').hip.x - 0.7) < 1e-9);
});

test('one person: slot follows their half', () => {
  const p = createPlayers();
  assert.equal(by(p.update([pose(0.8)], 0), 'P2').present, true);
  assert.equal(by(p.update([pose(0.8)], 0.1), 'P1').present, false);
});

test('identity stays stable when both drift into one half', () => {
  const p = createPlayers();
  p.update([pose(0.3), pose(0.7)], 0);
  const r = p.update([pose(0.45), pose(0.4)], 0.1); // both left half; P1 was nearest 0.4
  assert.notEqual(by(r, 'P1').hip.x, by(r, 'P2').hip.x);
  assert.equal(by(r, 'P1').live && by(r, 'P2').live, true);
});

test('slot stays present for grace period then drops', () => {
  const p = createPlayers();
  p.update([pose(0.3)], 0);
  assert.equal(by(p.update([], 0.3), 'P1').present, true);
  assert.equal(by(p.update([], 0.8), 'P1').present, false);
});

test('low visibility poses are ignored', () => {
  const p = createPlayers();
  assert.equal(by(p.update([pose(0.3, 0.1)], 0), 'P1').present, false);
});
