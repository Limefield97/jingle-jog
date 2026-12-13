// Track props: pickups, obstacles, power-ups, the sleigh, and particle effects.
//
// Conventions (same as avatars.js): origin on the ground at the prop's centre, obstacles face +Z
// (toward the oncoming runner, who runs toward -Z). One lane is LANE_W wide.
//
//   const p = createProp('present', { variant: 2 });   // -> { object, kind, box, update? }
//   scene.add(p.object); p.object.position.set(laneX, 0, z);
//   p.update?.(dt);                                      // spin/bob for pickups, wobble for obstacles
//
// `box` is the collision box relative to the prop origin: { halfW, halfD, minY, maxY }.
// Kind tells the game how to dodge:
//   'collect'  pickup          'lane'  step to another lane    'jump'  jump over it
//   'duck'     duck under it   'slide' moves sideways: lane change or jump
//   'power'    power-up pickup 'star'  sleigh-mode pickup      'fx'    visual only
import { THREE, build, rng } from './util.js';

export const LANE_W = 2.4;

const PRESENT_STYLES = [
  [0xd8343a, 0xffffff], [0x3b7ddd, 0xffd34d], [0x2fa84f, 0xd8343a],
  [0x8e4fd1, 0xff9ad0], [0x19a7a7, 0xff9a1f], [0xff7aa8, 0xffffff],
];
const GOLD = 0xffc928;

// ---------- pickups ----------
function presentShapes(body, ribbon, s = 1, extra = []) {
  const h = 0.46 * s, w = 0.5 * s;
  return [
    ['box', body, [0, h / 2, 0], [w, h, w]],
    ['box', body, [0, h + 0.03 * s, 0], [w * 1.08, 0.08 * s, w * 1.08]],
    ['box', ribbon, [0, h / 2, 0], [w * 1.02, h * 1.02, 0.09 * s]],
    ['box', ribbon, [0, h / 2, 0], [0.09 * s, h * 1.02, w * 1.02]],
    ['box', ribbon, [0, h + 0.04 * s, 0], [w * 1.1, 0.09 * s, 0.09 * s]],
    ['box', ribbon, [0, h + 0.04 * s, 0], [0.09 * s, 0.09 * s, w * 1.1]],
    ['sphere', ribbon, [-0.1 * s, h + 0.12 * s, 0], [0.11 * s, 0.07 * s, 0.07 * s], [0, 0, 0.5]],
    ['sphere', ribbon, [0.1 * s, h + 0.12 * s, 0], [0.11 * s, 0.07 * s, 0.07 * s], [0, 0, -0.5]],
    ['sphere', ribbon, [0, h + 0.1 * s, 0], 0.06 * s],
    ...extra,
  ];
}

function pickupWrap(shapes, { spin = 2.2, bob = 0.06, lift = 0.35 } = {}) {
  const object = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(build(shapes));
  inner.position.y = lift;
  object.add(inner);
  let t = Math.random() * 6;
  return {
    object,
    update(dt) { t += dt; inner.rotation.y += dt * spin; inner.position.y = lift + Math.sin(t * 3) * bob; },
  };
}

function present({ variant = 0, golden = false } = {}) {
  if (golden) {
    const sparkle = [0, 1, 2, 3].map((i) => ['sphere', 0xfff3b0, [Math.sin(i * 1.57) * 0.42, 0.4 + Math.cos(i * 2.3) * 0.12, Math.cos(i * 1.57) * 0.42], 0.045, [0, 0, 0], 'glow']);
    const w = pickupWrap(presentShapes(GOLD, 0xfff3b0, 1.25, sparkle), { spin: 3 });
    return { ...w, kind: 'collect', box: { halfW: 0.4, halfD: 0.4, minY: 0.2, maxY: 1.2 }, value: 10 };
  }
  const [b, r] = PRESENT_STYLES[variant % PRESENT_STYLES.length];
  const w = pickupWrap(presentShapes(b, r));
  return { ...w, kind: 'collect', box: { halfW: 0.35, halfD: 0.35, minY: 0.2, maxY: 1.0 }, value: 1 };
}

function star() {
  const shapes = [['sphere', GOLD, [0, 0, 0], [0.16, 0.16, 0.08], [0, 0, 0], 'glow']];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    shapes.push(['cone', GOLD, [Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0], [0.12, 0.3, 0.07], [0, 0, -a], 'glow']);
  }
  const w = pickupWrap(shapes, { spin: 2.6, bob: 0.1, lift: 0.5 });
  return { ...w, kind: 'star', box: { halfW: 0.4, halfD: 0.4, minY: 0.1, maxY: 0.9 }, value: 5 };
}

// ---------- power-ups ----------
const ring = (c) => ['torus', c, [0, 0.3, 0], [0.5, 0.5, 0.3], [Math.PI / 2, 0, 0], 'glow'];

function powerMagnet() {
  const shapes = [
    ring(0xffe27a),
    ['sphere', 0xd8343a, [0, 0.3, 0], [0.22, 0.26, 0.15]],
    ['sphere', 0xd8343a, [0.19, 0.28, 0.0], [0.1, 0.07, 0.07], [0, 0, 0.7]],
    ['box', white, [0, 0.1, 0], [0.26, 0.09, 0.19]],
    // horseshoe magnet hovering above the mitten
    ['box', 0x8a97a8, [-0.1, 0.62, 0], [0.07, 0.22, 0.07]], ['box', 0x8a97a8, [0.1, 0.62, 0], [0.07, 0.22, 0.07]],
    ['box', 0xd8343a, [0, 0.76, 0], [0.27, 0.07, 0.07]],
    ['box', 0xffffff, [-0.1, 0.5, 0], [0.075, 0.05, 0.075]], ['box', 0xffffff, [0.1, 0.5, 0], [0.075, 0.05, 0.075]],
  ];
  return { ...pickupWrap(shapes, { lift: 0.4 }), kind: 'power', power: 'magnet', box: pickBox() };
}
function powerCocoa() {
  const shapes = [
    ring(0xffa86b),
    ['cyl', 0xf5efe6, [0, 0.3, 0], [0.18, 0.28, 0.18]],
    ['cyl', 0x6b3a1e, [0, 0.43, 0], [0.16, 0.03, 0.16]],
    ['torus', 0xf5efe6, [0.2, 0.3, 0], [0.09, 0.09, 0.4], [0, 0, 0]],
    ['box', white, [-0.05, 0.47, 0.03], 0.07], ['box', white, [0.06, 0.47, -0.03], 0.06],
    ['box', 0xd8343a, [0, 0.3, -0.18], [0.16, 0.05, 0.015]],
    ['sphere', 0xffffff, [0, 0.66, 0], [0.06, 0.1, 0.06], [0, 0, 0], 'glow'],
    ['sphere', 0xffffff, [0.05, 0.82, 0], [0.05, 0.08, 0.05], [0, 0, 0], 'glow'],
  ];
  return { ...pickupWrap(shapes, { lift: 0.4 }), kind: 'power', power: 'shield', box: pickBox() };
}
function powerJingle() {
  const bell = (x, s) => [
    ['hemi', GOLD, [x, 0.34 * s, 0], [0.2 * s, 0.26 * s, 0.2 * s]],
    ['cyl', GOLD, [x, 0.3 * s, 0], [0.2 * s, 0.07 * s, 0.2 * s]],
    ['sphere', 0x7a5a00, [x, 0.22 * s, 0], 0.045 * s],
    ['sphere', 0xd8343a, [x, 0.6 * s, 0], 0.045 * s],
  ];
  const shapes = [ring(0xffe27a), ...bell(-0.17, 1), ...bell(0.17, 0.85),
    ['box', 0xd8343a, [0, 0.62, 0], [0.4, 0.04, 0.04]]];
  return { ...pickupWrap(shapes, { lift: 0.45 }), kind: 'power', power: 'double', box: pickBox() };
}
function powerSleigh() {
  const shapes = [
    ring(0xff7a7a),
    ['box', 0xd8343a, [0, 0.28, 0], [0.38, 0.13, 0.2]],
    ['box', 0xd8343a, [-0.2, 0.38, 0], [0.05, 0.2, 0.2]],
    ['torus', GOLD, [0.2, 0.34, 0], [0.09, 0.09, 0.4]],
    ['box', GOLD, [0, 0.16, 0.1], [0.46, 0.03, 0.03]], ['box', GOLD, [0, 0.16, -0.1], [0.46, 0.03, 0.03]],
    ['sphere', 0x2fa84f, [0, 0.4, 0], [0.12, 0.1, 0.12]],
    ['sphere', 0xfff3b0, [0, 0.72, 0], 0.05, [0, 0, 0], 'glow'],
  ];
  return { ...pickupWrap(shapes, { lift: 0.4, spin: 2.8 }), kind: 'power', power: 'sleigh', box: pickBox() };
}
function powerAngel() {
  const shapes = [
    ['torus', 0xfff3b0, [0, 0.9, 0], [0.16, 0.16, 0.3], [Math.PI / 2, 0, 0], 'glow'],
    ['cone', 0xffffff, [0, 0.3, 0], [0.2, 0.5, 0.2]],
    ['sphere', 0xfff0e0, [0, 0.68, 0], 0.13],
    ['sphere', 0xdff3ff, [-0.24, 0.45, 0.05], [0.2, 0.12, 0.04], [0, 0, 0.5], 'glow'],
    ['sphere', 0xdff3ff, [0.24, 0.45, 0.05], [0.2, 0.12, 0.04], [0, 0, -0.5], 'glow'],
    ring(0xbfe9ff),
  ];
  return { ...pickupWrap(shapes, { lift: 0.4, spin: 1.8 }), kind: 'power', power: 'angel', box: pickBox() };
}
function powerSnowball() {
  const shapes = [
    ring(0x9fd8ff),
    ['sphere', 0xf4f8ff, [0, 0.38, 0], 0.26],
    ['torus', 0x3b7ddd, [0, 0.38, 0], [0.265, 0.265, 0.3], [Math.PI / 2, 0, 0]],
    ['sphere', GOLD, [0, 0.38, -0.27], [0.08, 0.08, 0.04], [0, 0, 0], 'glow'],
  ];
  return { ...pickupWrap(shapes, { lift: 0.4 }), kind: 'power', power: 'snowball', box: pickBox() };
}
const white = 0xffffff;
function pickBox() { return { halfW: 0.45, halfD: 0.45, minY: 0.1, maxY: 1.1 }; }

// ---------- reindeer (obstacle and sleigh team) ----------
const FUR = 0x9a6234, FUR_L = 0xe8d3a8, HOOF = 0x2a2233;

function buildReindeer({ redNose = false } = {}) {
  const object = new THREE.Group();
  object.add(build([
    ['sphere', FUR, [0, 0.9, 0], [0.37, 0.35, 0.62]],
    ['sphere', FUR_L, [0, 0.8, 0.42], [0.28, 0.24, 0.26]],
    ['cyl', FUR, [0, 1.18, 0.56], [0.12, 0.45, 0.12], [0.55, 0, 0]],
    ['sphere', FUR, [0, 1.45, 0.82], [0.2, 0.18, 0.24]],
    ['sphere', FUR_L, [0, 1.38, 1.02], [0.12, 0.11, 0.14]],
    ['sphere', redNose ? 0xff2a2a : HOOF, [0, 1.4, 1.15], 0.07, [0, 0, 0], redNose ? 'glow' : undefined],
    ['sphere', 0xffffff, [-0.1, 1.5, 0.98], [0.055, 0.065, 0.04]], ['sphere', 0xffffff, [0.1, 1.5, 0.98], [0.055, 0.065, 0.04]],
    ['sphere', HOOF, [-0.1, 1.5, 1.015], 0.032], ['sphere', HOOF, [0.1, 1.5, 1.015], 0.032],
    ['cone', FUR, [-0.2, 1.62, 0.75], [0.06, 0.18, 0.05], [0, 0, 1.1]], ['cone', FUR, [0.2, 1.62, 0.75], [0.06, 0.18, 0.05], [0, 0, -1.1]],
    ...[-1, 1].flatMap((s) => [
      ['cyl', 0xc9a56a, [s * 0.14, 1.78, 0.72], [0.025, 0.34, 0.025], [0, 0, -s * 0.35]],
      ['cyl', 0xc9a56a, [s * 0.27, 1.9, 0.72], [0.02, 0.2, 0.02], [0, 0, -s * 1.1]],
      ['cyl', 0xc9a56a, [s * 0.2, 1.97, 0.72], [0.02, 0.18, 0.02], [0, 0, s * 0.4]],
    ]),
    ['sphere', white, [0, 1.02, -0.6], 0.1],
  ]));
  const legs = [];
  for (const [x, z] of [[-0.17, 0.36], [0.17, 0.36], [-0.17, -0.34], [0.17, -0.34]]) {
    const g = new THREE.Group();
    g.position.set(x, 0.68, z);
    g.add(build([['cyl', FUR, [0, -0.32, 0], [0.065, 0.66, 0.065]], ['cyl', HOOF, [0, -0.64, 0], [0.075, 0.08, 0.075]]]));
    object.add(g); legs.push(g);
  }
  return { object, legs };
}

function reindeer() {
  const { object, legs } = buildReindeer();
  const wrap = new THREE.Group(); wrap.add(object);
  let t = Math.random() * 6;
  return {
    object: wrap, kind: 'lane', box: { halfW: 0.5, halfD: 0.8, minY: 0, maxY: 1.7 },
    update(dt) { t += dt; object.rotation.z = Math.sin(t * 2) * 0.02; object.position.y = Math.sin(t * 4) * 0.015; legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3 + i) * 0.04; }); },
  };
}

// ---------- ground obstacles ----------
function snowdrift() {
  const r = rng(11);
  const shapes = [
    ['sphere', 0xf3f7ff, [0, 0.1, 0], [1.05, 0.5, 0.6]],
    ['sphere', 0xe6f0ff, [-0.55, 0.08, 0.12], [0.55, 0.38, 0.45]],
    ['sphere', 0xffffff, [0.5, 0.1, -0.1], [0.55, 0.42, 0.45]],
    ['sphere', 0xdcebff, [0.1, 0.05, 0.4], [0.6, 0.3, 0.3]],
    ...[0, 1, 2, 3, 4].map(() => ['sphere', 0xffffff, [(r() - 0.5) * 1.6, 0.45 + r() * 0.1, (r() - 0.5) * 0.5], 0.035, [0, 0, 0], 'glow']),
  ];
  return { object: build(shapes), kind: 'jump', box: { halfW: 1.0, halfD: 0.55, minY: 0, maxY: 0.55 } };
}
function log() {
  const shapes = [
    ['cyl', 0x7a4b25, [0, 0.3, 0], [0.3, 1.9, 0.3], [0, 0, Math.PI / 2]],
    ['cyl', 0xd9b27a, [0.951, 0.3, 0], [0.26, 0.02, 0.26], [0, 0, Math.PI / 2]],
    ['cyl', 0xd9b27a, [-0.951, 0.3, 0], [0.26, 0.02, 0.26], [0, 0, Math.PI / 2]],
    ['cyl', 0x5a3416, [0.3, 0.3, 0.29], [0.04, 0.5, 0.04], [Math.PI / 2, 0, 0.3]],
    ['sphere', 0xffffff, [-0.2, 0.58, 0], [0.5, 0.1, 0.22]], ['sphere', 0xffffff, [0.45, 0.57, 0], [0.3, 0.08, 0.2]],
    ['sphere', 0xeaf3ff, [0, 0.0, 0.25], [1.1, 0.12, 0.2]],
  ];
  return { object: build(shapes), kind: 'jump', box: { halfW: 1.0, halfD: 0.35, minY: 0, maxY: 0.62 } };
}
function toytrain() {
  const wheel = (x, z) => ['cyl', 0x2a2233, [x, 0.12, z], [0.12, 0.06, 0.12], [0, 0, Math.PI / 2]];
  const shapes = [
    ['box', 0x8a97a8, [0, 0.03, -0.25], [2.2, 0.05, 0.05]], ['box', 0x8a97a8, [0, 0.03, 0.25], [2.2, 0.05, 0.05]],
    ...[-1, -0.5, 0, 0.5, 1].map((x) => ['box', 0x7a4b25, [x, 0.01, 0], [0.1, 0.03, 0.7]]),
    // engine
    ['box', 0xd8343a, [-0.55, 0.3, 0], [0.7, 0.3, 0.42]], ['box', 0x3b7ddd, [-0.4, 0.55, 0], [0.34, 0.26, 0.42]],
    ['cyl', 0x2a2233, [-0.8, 0.58, 0], [0.09, 0.28, 0.09]], ['sphere', white, [-0.8, 0.8, 0], [0.12, 0.08, 0.12]],
    ['sphere', GOLD, [-0.9, 0.3, 0.0], [0.06, 0.1, 0.1], [0, 0, 0], 'glow'],
    // car
    ['box', 0x2fa84f, [0.5, 0.28, 0], [0.7, 0.26, 0.42]], ['box', 0xffd34d, [0.5, 0.5, 0], [0.5, 0.18, 0.3]],
    ['sphere', 0xd8343a, [0.4, 0.65, 0], 0.07], ['sphere', 0x3b7ddd, [0.6, 0.65, 0.05], 0.07],
    wheel(-0.8, 0.22), wheel(-0.8, -0.22), wheel(-0.35, 0.22), wheel(-0.35, -0.22),
    wheel(0.3, 0.22), wheel(0.3, -0.22), wheel(0.7, 0.22), wheel(0.7, -0.22),
  ];
  return { object: build(shapes), kind: 'jump', box: { halfW: 1.1, halfD: 0.35, minY: 0, maxY: 0.8 } };
}

// ---------- overhead obstacles (duck) ----------
function garland() {
  const shapes = [];
  const pts = 13;
  for (const s of [-1, 1]) {
    shapes.push(['cyl', 0x7a4b25, [s * 1.2, 1.05, 0], [0.09, 2.1, 0.09]]);
    shapes.push(['sphere', GOLD, [s * 1.2, 2.15, 0], 0.13]);
  }
  const r = rng(5);
  for (let i = 0; i < pts; i++) {
    const u = i / (pts - 1), x = -1.2 + u * 2.4;
    const y = 1.78 - Math.sin(u * Math.PI) * 0.72; // sags to 1.06 in the middle
    shapes.push(['sphere', 0x2f8f46, [x, y, 0], [0.2, 0.17, 0.17]]);
    shapes.push(['sphere', 0x38a553, [x + 0.08, y + 0.1, 0.06], [0.13, 0.1, 0.1]]);
    if (i % 2 === 0) shapes.push(['sphere', [0xff5a5a, 0xffd34d, 0x4da6ff, 0xff9ad0][(i / 2) % 4], [x, y - 0.1, -0.15], 0.05, [0, 0, 0], 'glow']);
    if (i % 4 === 2) {
      shapes.push(['sphere', 0xd8343a, [x, y - 0.22, 0], 0.09]);
      shapes.push(['cyl', GOLD, [x, y - 0.12, 0], [0.012, 0.1, 0.012]]);
    }
    if (r() > 2) shapes.push(null);
  }
  return { object: build(shapes), kind: 'duck', box: { halfW: 1.2, halfD: 0.2, minY: 0.88, maxY: 2.0 } };
}
function candyarch() {
  const stripes = (axis, len, centre, rad, count) => {
    const out = [];
    const seg = len / count;
    for (let i = 0; i < count; i++) {
      const o = -len / 2 + seg * (i + 0.5);
      const c = i % 2 ? 0xffffff : 0xd8343a;
      if (axis === 'x') out.push(['cyl', c, [o, centre, 0], [rad, seg * 1.02, rad], [0, 0, Math.PI / 2]]);
      else out.push(['cyl', c, [centre[0], o + len / 2, 0], [rad, seg * 1.02, rad]]);
    }
    return out;
  };
  const shapes = [
    ...stripes('x', 2.6, 1.17, 0.22, 10),
    ...[-1, 1].flatMap((s) => {
      const out = [];
      for (let i = 0; i < 6; i++) out.push(['cyl', i % 2 ? 0xffffff : 0xd8343a, [s * 1.2, 0.1 + i * 0.2, 0], [0.17, 0.205, 0.17]]);
      return out;
    }),
    ...[-1, 1].map((s) => ['sphere', 0x2fa84f, [s * 1.2, 1.4, 0.2], [0.12, 0.08, 0.12]]),
    ['sphere', 0xd8343a, [0, 1.42, 0.2], 0.1], ['sphere', 0xd8343a, [0.15, 1.38, 0.2], 0.08],
  ];
  return { object: build(shapes), kind: 'duck', box: { halfW: 1.3, halfD: 0.25, minY: 0.92, maxY: 1.4 } };
}
function lowbranch() {
  const shapes = [
    ['cyl', 0x6b4423, [-1.55, 1.2, 0], [0.22, 2.4, 0.22]],
    ['cone', 0x2f8f46, [-1.55, 2.2, 0], [0.9, 1.3, 0.9]], ['cone', 0x38a553, [-1.55, 2.9, 0], [0.65, 1.1, 0.65]],
    ['cyl', 0x6b4423, [-0.2, 1.22, 0], [0.11, 2.8, 0.11], [0, 0, Math.PI / 2 - 0.03]],
    ['sphere', 0x2f8f46, [0.5, 1.2, 0], [0.5, 0.2, 0.32]], ['sphere', 0x38a553, [-0.3, 1.28, 0.05], [0.55, 0.2, 0.32]],
    ['sphere', 0x2f8f46, [0.95, 1.14, 0.05], [0.3, 0.17, 0.25]],
    ['sphere', 0xffffff, [0.4, 1.4, 0], [0.4, 0.07, 0.25]], ['sphere', 0xffffff, [-0.35, 1.47, 0], [0.4, 0.07, 0.25]],
    ['sphere', 0xffffff, [-1.55, 1.9, 0.0], [0.7, 0.08, 0.7]],
    ['sphere', 0xd8343a, [0.1, 1.05, 0.12], 0.07], ['sphere', GOLD, [0.75, 1.0, 0.1], 0.06],
  ];
  return { object: build(shapes), kind: 'duck', box: { halfW: 1.25, halfD: 0.3, minY: 0.92, maxY: 1.5 } };
}

// ---------- slider ----------
function sledsnowman() {
  const object = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(build([
    ['box', 0x8a5a2b, [0, 0.2, 0], [0.9, 0.08, 0.7]],
    ['box', 0xd8343a, [0, 0.12, -0.3], [0.9, 0.04, 0.05]],
    ['box', GOLD, [-0.4, 0.07, 0], [0.05, 0.05, 0.95]], ['box', GOLD, [0.4, 0.07, 0], [0.05, 0.05, 0.95]],
    ['torus', GOLD, [-0.4, 0.14, -0.5], [0.09, 0.09, 0.6], [0, Math.PI / 2, 0]], ['torus', GOLD, [0.4, 0.14, -0.5], [0.09, 0.09, 0.6], [0, Math.PI / 2, 0]],
    ['sphere', 0xf4f8ff, [0, 0.55, 0], [0.3, 0.27, 0.28]], ['sphere', 0xf4f8ff, [0, 0.95, 0], [0.22, 0.2, 0.2]],
    ['cone', 0xff8a1f, [0, 0.95, 0.24], [0.045, 0.2, 0.045], [Math.PI / 2, 0, 0]],
    ['sphere', 0x2a2233, [-0.07, 1.02, 0.18], 0.03], ['sphere', 0x2a2233, [0.07, 1.02, 0.18], 0.03],
    ['cyl', 0x2fa84f, [0, 0.83, 0], [0.23, 0.07, 0.23]], ['box', 0x2fa84f, [0.1, 0.7, 0.2], [0.07, 0.2, 0.03]],
    ['cyl', 0x1c1c26, [0, 1.15, 0], [0.2, 0.04, 0.2]], ['cyl', 0x1c1c26, [0, 1.25, 0], [0.13, 0.18, 0.13]],
  ]));
  object.add(inner);
  let t = 0;
  return {
    object, kind: 'slide', box: { halfW: 0.55, halfD: 0.45, minY: 0, maxY: 1.2 },
    update(dt) { t += dt; inner.rotation.z = Math.sin(t * 7) * 0.05; inner.rotation.y = Math.sin(t * 3) * 0.1; },
  };
}

// ---------- crash site ----------
function snowbank() {
  const shapes = [
    ['sphere', 0xf3f7ff, [0, 0.0, 0], [1.1, 0.55, 0.75]],
    ['sphere', 0xe6f0ff, [-0.7, -0.05, 0.2], [0.6, 0.4, 0.5]], ['sphere', 0xffffff, [0.7, -0.05, 0.15], [0.6, 0.42, 0.5]],
    ['sphere', 0xdcebff, [0, -0.05, 0.55], [0.8, 0.3, 0.35]],
  ];
  return { object: build(shapes), kind: 'fx', box: { halfW: 1, halfD: 0.7, minY: 0, maxY: 0.5 } };
}

// ---------- registry ----------
export const PROPS = {
  present, star,
  powerMagnet, powerCocoa, powerJingle, powerSleigh, powerAngel, powerSnowball,
  reindeer, snowdrift, log, toytrain, garland, candyarch, lowbranch, sledsnowman, snowbank,
};

/** @returns {{object:THREE.Object3D, kind:string, box:object, update?:(dt:number)=>void, value?:number, power?:string}} */
export function createProp(name, opts = {}) {
  const f = PROPS[name];
  if (!f) throw new Error(`Unknown prop: ${name}`);
  return f(opts);
}

// ---------- sleigh with flying reindeer team ----------
export function createSleigh() {
  const object = new THREE.Group();
  object.add(build([
    ['box', 0xd8343a, [0, 0.42, 0.2], [0.95, 0.22, 1.5]],
    ['box', 0xb52a30, [-0.5, 0.62, 0.2], [0.07, 0.3, 1.5]], ['box', 0xb52a30, [0.5, 0.62, 0.2], [0.07, 0.3, 1.5]],
    ['box', 0xb52a30, [0, 0.7, 0.98], [1.0, 0.45, 0.08]],
    ['sphere', 0xd8343a, [0, 0.55, -0.62], [0.5, 0.25, 0.28]],
    ['box', GOLD, [-0.5, 0.78, 0.2], [0.09, 0.05, 1.55]], ['box', GOLD, [0.5, 0.78, 0.2], [0.09, 0.05, 1.55]],
    ['box', 0x6b3a1e, [0, 0.58, 0.35], [0.8, 0.12, 0.55]],
    ['box', GOLD, [-0.46, 0.14, 0.2], [0.07, 0.07, 1.9]], ['box', GOLD, [0.46, 0.14, 0.2], [0.07, 0.07, 1.9]],
    ['torus', GOLD, [-0.46, 0.34, -0.85], [0.22, 0.22, 0.3], [0, Math.PI / 2, 0]], ['torus', GOLD, [0.46, 0.34, -0.85], [0.22, 0.22, 0.3], [0, Math.PI / 2, 0]],
    ['box', GOLD, [-0.46, 0.3, 0.0], [0.05, 0.3, 0.05]], ['box', GOLD, [0.46, 0.3, 0.0], [0.05, 0.3, 0.05]],
    ['box', GOLD, [-0.46, 0.3, 0.7], [0.05, 0.3, 0.05]], ['box', GOLD, [0.46, 0.3, 0.7], [0.05, 0.3, 0.05]],
    // sack of presents in the back
    ['sphere', 0x7a4b25, [0, 0.95, 0.85], [0.42, 0.4, 0.3]], ['sphere', 0xd8343a, [0, 1.3, 0.85], [0.12, 0.08, 0.12]],
    ['box', 0x3b7ddd, [-0.25, 1.15, 0.75], 0.2, [0.2, 0.3, 0.2]], ['box', 0x2fa84f, [0.2, 1.2, 0.8], 0.18, [0.1, 0.5, 0.1]],
  ]));
  const team = [];
  [[-0.55, -2.4, false], [0.55, -2.4, false], [-0.55, -3.9, false], [0.55, -3.9, true]].forEach(([x, z, red], i) => {
    const { object: d, legs } = buildReindeer({ redNose: red });
    d.rotation.y = Math.PI; // face -Z
    const g = new THREE.Group(); g.add(d); g.position.set(x, 0.7, z); g.scale.setScalar(0.85);
    object.add(g); team.push({ g, legs, i });
  });
  for (const s of [-1, 1]) object.add(build([['box', 0x6b3a1e, [s * 0.55, 1.0, -2.1], [0.03, 0.03, 3.8]]]));
  let t = 0;
  return {
    object, seat: new THREE.Vector3(0, 0.62, 0.35), kind: 'fx',
    update(dt) {
      t += dt;
      for (const { g, legs, i } of team) {
        g.position.y = 0.7 + Math.sin(t * 5 + i * 0.9) * 0.12;
        legs.forEach((l, k) => { l.rotation.x = -0.9 + Math.sin(t * 9 + i + (k % 2) * 1.4) * 0.5; });
      }
      object.rotation.z = Math.sin(t * 2) * 0.03;
    },
  };
}

// ---------- particles ----------
/** Burst of points: confetti, snow puffs, sparkles. Add .object to the scene; remove it when .done. */
export function createParticles({ count = 40, colors = [0xffffff], size = 0.18, speed = 4, gravity = 9, life = 0.9, upBias = 0.6, glow = true } = {}) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), vel = [];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random();
    vel.push([Math.cos(a) * speed * e, speed * (upBias + Math.random() * 0.6), Math.sin(a) * speed * e]);
    c.set(colors[i % colors.length]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true });
  const object = new THREE.Points(g, mat);
  object.frustumCulled = false;
  const api = {
    object, done: false, age: 0,
    update(dt) {
      api.age += dt;
      for (let i = 0; i < count; i++) {
        vel[i][1] -= gravity * dt;
        pos[i * 3] += vel[i][0] * dt; pos[i * 3 + 1] += vel[i][1] * dt; pos[i * 3 + 2] += vel[i][2] * dt;
      }
      g.attributes.position.needsUpdate = true;
      mat.opacity = Math.max(0, 1 - api.age / life);
      if (api.age >= life) api.done = true;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
  return api;
}

export const createConfetti = () => createParticles({ count: 90, size: 0.22, speed: 5, gravity: 5, life: 1.8, colors: [0xff5a5a, 0xffd34d, 0x4dd16b, 0x4da6ff, 0xb05aff, 0xffffff] });
export const createSnowPuff = () => createParticles({ count: 35, size: 0.3, speed: 2.4, gravity: 3, life: 0.8, colors: [0xffffff, 0xdcebff] });
export const createSparkle = (color = GOLD) => createParticles({ count: 14, size: 0.16, speed: 1.6, gravity: 0, life: 0.5, upBias: 0.2, colors: [color, 0xffffff] });

/** Little wrapped presents tumbling out of a crash. */
export function createPresentBurst(n = 7) {
  const object = new THREE.Group();
  const bits = [];
  for (let i = 0; i < n; i++) {
    const [b, r] = PRESENT_STYLES[i % PRESENT_STYLES.length];
    const m = build(presentShapes(b, r, 0.55));
    object.add(m);
    const a = Math.random() * Math.PI * 2;
    bits.push({ m, v: [Math.cos(a) * (1.2 + Math.random() * 2), 4.5 + Math.random() * 2.5, Math.sin(a) * (1.2 + Math.random() * 2)], s: [Math.random() * 8, Math.random() * 8] });
  }
  const api = {
    object, done: false, age: 0,
    update(dt) {
      api.age += dt;
      for (const b of bits) {
        b.v[1] -= 14 * dt;
        b.m.position.x += b.v[0] * dt; b.m.position.z += b.v[2] * dt;
        b.m.position.y = Math.max(0, b.m.position.y + b.v[1] * dt);
        if (b.m.position.y === 0) { b.v[0] *= 0.9; b.v[2] *= 0.9; b.v[1] = 0; }
        else { b.m.rotation.x += b.s[0] * dt; b.m.rotation.z += b.s[1] * dt; }
      }
      if (api.age > 2.5) api.done = true;
    },
  };
  return api;
}
