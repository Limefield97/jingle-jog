// Six original runner characters, built from primitives.
//
// Conventions (shared with props.js):
//   units are metres-ish, origin at the feet, character faces -Z (the run direction),
//   X is sideways, Y is up. Standing height ~1.5, ducking height ~0.75.
//
// Usage:
//   const a = createAvatar('penguin', { colorIndex: 1, hat: 'santa', scarf: 'candy' });
//   scene.add(a.object);
//   a.setAnim('run');            // 'idle' | 'run' | 'jump' | 'duck' | 'crash' | 'cheer'
//   a.update(dt, speedFactor);   // call every frame; speedFactor ~1 at start speed
//   a.setStyle({ colorIndex: 2, hat: 'crown', scarf: 'none' });
// The game moves a.object (lane x, jump y). The avatar only animates its own body.
import { THREE, build, clear, blobShadow } from './util.js';

export const AVATAR_BOX = { halfWidth: 0.4, standingHeight: 1.5, duckingHeight: 0.75 };

// ---------- characters ----------
// Each character gives: layout numbers + shape lists relative to each pivot.
const skin = 0xf6c9a0, dark = 0x2a2233, white = 0xffffff;
const eyes = (y, z, spread, r = 0.075) => [
  ['sphere', white, [-spread, y, z], [r, r * 1.15, r * 0.6]],
  ['sphere', white, [spread, y, z], [r, r * 1.15, r * 0.6]],
  ['sphere', dark, [-spread, y - 0.005, z - r * 0.35], [r * 0.55, r * 0.7, r * 0.4]],
  ['sphere', dark, [spread, y - 0.005, z - r * 0.35], [r * 0.55, r * 0.7, r * 0.4]],
];
const limb = (c, len, r, endC, endR, rot = [0, 0, 0]) => [
  ['cyl', c, [0, -len / 2, 0], [r, len, r], rot],
  ['sphere', endC, [0, -len - endR * 0.3, 0], endR],
];

export const AVATARS = {
  elf: {
    name: 'Elf', colors: [0x2fa84f, 0xd8343a, 0x3b7ddd, 0x8e4fd1], defaultHat: 'elfcap',
    layout: { hipY: 0.5, legX: 0.14, shoulderY: 1.05, shoulderX: 0.34, headY: 1.35, neckY: 1.08, hatY: 0.25, headR: 0.3 },
    parts: (c) => ({
      torso: [
        ['cyl', c, [0, 0.8, 0], [0.3, 0.56, 0.24]],
        ['cyl', 0x4a2d1a, [0, 0.62, 0], [0.32, 0.09, 0.26]],
        ['box', 0xffd34d, [0, 0.62, -0.26], [0.12, 0.1, 0.03]],
        ['sphere', white, [0, 1.06, 0], [0.3, 0.07, 0.24]],
      ],
      head: [
        ['sphere', skin, [0, 0, 0], [0.3, 0.28, 0.28]],
        ['cone', skin, [-0.34, 0.04, 0], [0.07, 0.3, 0.07], [0, 0, 1.9]],
        ['cone', skin, [0.34, 0.04, 0], [0.07, 0.3, 0.07], [0, 0, -1.9]],
        ['sphere', 0xf29a9a, [-0.17, -0.07, -0.22], [0.06, 0.04, 0.03]],
        ['sphere', 0xf29a9a, [0.17, -0.07, -0.22], [0.06, 0.04, 0.03]],
        ['box', 0xb5483f, [0, -0.1, -0.27], [0.1, 0.025, 0.02]],
        ...eyes(0.04, -0.25, 0.1),
        ['sphere', 0x8a4b22, [0, 0.12, 0.12], [0.27, 0.17, 0.15]],
      ],
      armL: limb(c, 0.34, 0.085, skin, 0.1), armR: limb(c, 0.34, 0.085, skin, 0.1),
      legL: [['cyl', 0xd8343a, [0, -0.15, 0], [0.1, 0.3, 0.1]], ['cyl', white, [0, -0.33, 0], [0.101, 0.1, 0.101]],
        ['box', 0x4a2d1a, [0, -0.45, -0.05], [0.2, 0.12, 0.32]], ['sphere', 0x4a2d1a, [0, -0.43, -0.22], [0.08, 0.08, 0.08]]],
      legR: [['cyl', 0xd8343a, [0, -0.15, 0], [0.1, 0.3, 0.1]], ['cyl', white, [0, -0.33, 0], [0.101, 0.1, 0.101]],
        ['box', 0x4a2d1a, [0, -0.45, -0.05], [0.2, 0.12, 0.32]], ['sphere', 0x4a2d1a, [0, -0.43, -0.22], [0.08, 0.08, 0.08]]],
    }),
  },

  snowman: {
    name: 'Snowman', colors: [0xf4f8ff, 0xcfe6ff, 0xffd6e6, 0xd4f5df], defaultHat: 'tophat',
    layout: { hipY: 0.3, legX: 0.17, shoulderY: 0.95, shoulderX: 0.38, headY: 1.38, neckY: 1.12, hatY: 0.24, headR: 0.28 },
    parts: (c) => ({
      torso: [
        ['sphere', c, [0, 0.5, 0], [0.44, 0.4, 0.42]],
        ['sphere', c, [0, 0.95, 0], [0.34, 0.32, 0.32]],
        ['sphere', dark, [0, 0.86, -0.31], 0.045], ['sphere', dark, [0, 0.7, -0.4], 0.045], ['sphere', dark, [0, 0.54, -0.42], 0.045],
      ],
      head: [
        ['sphere', c, [0, 0, 0], [0.28, 0.27, 0.27]],
        ['cone', 0xff8a1f, [0, -0.02, -0.4], [0.06, 0.26, 0.06], [-Math.PI / 2, 0, 0]],
        ['sphere', dark, [-0.1, 0.07, -0.25], 0.04], ['sphere', dark, [0.1, 0.07, -0.25], 0.04],
        ...[-0.12, -0.06, 0, 0.06, 0.12].map((x, i) => ['sphere', dark, [x, -0.11 - (i % 4 === 0 ? 0 : 0.03) * 0 - Math.abs(x) * -0.25, -0.24], 0.022]),
      ],
      armL: [['cyl', 0x6b4423, [0, -0.2, 0], [0.025, 0.4, 0.025]], ['cyl', 0x6b4423, [0.05, -0.38, 0], [0.018, 0.14, 0.018], [0, 0, 0.7]]],
      armR: [['cyl', 0x6b4423, [0, -0.2, 0], [0.025, 0.4, 0.025]], ['cyl', 0x6b4423, [-0.05, -0.38, 0], [0.018, 0.14, 0.018], [0, 0, -0.7]]],
      legL: [['sphere', c, [0, -0.1, 0], [0.16, 0.2, 0.2]]],
      legR: [['sphere', c, [0, -0.1, 0], [0.16, 0.2, 0.2]]],
    }),
  },

  penguin: {
    name: 'Penguin', colors: [0x2b2f45, 0x2f5fb8, 0x7a45b8, 0x1f8f8f], defaultHat: 'beanie',
    layout: { hipY: 0.18, legX: 0.15, shoulderY: 0.92, shoulderX: 0.42, headY: 1.27, neckY: 1.06, hatY: 0.26, headR: 0.3 },
    parts: (c) => ({
      torso: [
        ['sphere', c, [0, 0.62, 0.02], [0.44, 0.52, 0.38]],
        ['sphere', white, [0, 0.58, -0.1], [0.32, 0.42, 0.3]],
      ],
      head: [
        ['sphere', c, [0, 0, 0], [0.31, 0.29, 0.29]],
        ['sphere', white, [0, -0.02, -0.08], [0.24, 0.22, 0.2]],
        ...eyes(0.05, -0.26, 0.1, 0.085),
        ['cone', 0xff9a1f, [0, -0.06, -0.33], [0.075, 0.2, 0.075], [-Math.PI / 2, 0, 0]],
      ],
      armL: [['sphere', c, [0.03, -0.2, 0], [0.07, 0.3, 0.14], [0, 0, -0.15]]],
      armR: [['sphere', c, [-0.03, -0.2, 0], [0.07, 0.3, 0.14], [0, 0, 0.15]]],
      legL: [['box', 0xff9a1f, [0, -0.05, -0.08], [0.24, 0.1, 0.36]]],
      legR: [['box', 0xff9a1f, [0, -0.05, -0.08], [0.24, 0.1, 0.36]]],
    }),
  },

  gingerbread: {
    name: 'Gingerbread kid', colors: [0xc27a3a, 0x7a4524, 0xe8a0b4, 0x9ed8b0], defaultHat: 'none',
    layout: { hipY: 0.5, legX: 0.15, shoulderY: 1.02, shoulderX: 0.36, headY: 1.28, neckY: 1.0, hatY: 0.38, headR: 0.38 },
    parts: (c) => ({
      torso: [
        ['box', c, [0, 0.76, 0], [0.5, 0.56, 0.3]],
        ['sphere', white, [0, 0.9, -0.16], 0.055], ['sphere', white, [0, 0.74, -0.16], 0.055], ['sphere', white, [0, 0.58, -0.16], 0.055],
        ['box', white, [0, 0.5, -0.155], [0.5, 0.04, 0.02]],
      ],
      head: [
        ['sphere', c, [0, 0, 0], [0.4, 0.36, 0.3]],
        ...eyes(0.05, -0.27, 0.14, 0.07),
        ['sphere', 0xff7a8a, [-0.22, -0.06, -0.24], [0.07, 0.05, 0.03]], ['sphere', 0xff7a8a, [0.22, -0.06, -0.24], [0.07, 0.05, 0.03]],
        ...[-0.1, -0.05, 0, 0.05, 0.1].map((x) => ['sphere', white, [x, -0.14 + Math.abs(x) * -0.8 + 0.07, -0.29], 0.025]),
        ['sphere', white, [0, 0.33, -0.1], [0.1, 0.05, 0.05]],
      ],
      armL: [['box', c, [0, -0.17, 0], [0.16, 0.36, 0.2]], ['box', white, [0, -0.33, 0], [0.17, 0.04, 0.21]]],
      armR: [['box', c, [0, -0.17, 0], [0.16, 0.36, 0.2]], ['box', white, [0, -0.33, 0], [0.17, 0.04, 0.21]]],
      legL: [['box', c, [0, -0.25, 0], [0.2, 0.5, 0.22]], ['box', white, [0, -0.46, 0], [0.21, 0.04, 0.23]]],
      legR: [['box', c, [0, -0.25, 0], [0.2, 0.5, 0.22]], ['box', white, [0, -0.46, 0], [0.21, 0.04, 0.23]]],
    }),
  },

  polarbear: {
    name: 'Polar bear', colors: [0xf7f4ee, 0xe6dcc8, 0xd2e8f7, 0xf5d9e4], defaultHat: 'none',
    layout: { hipY: 0.42, legX: 0.18, shoulderY: 1.0, shoulderX: 0.4, headY: 1.28, neckY: 1.04, hatY: 0.3, headR: 0.34 },
    parts: (c) => ({
      torso: [['sphere', c, [0, 0.72, 0.03], [0.46, 0.46, 0.4]]],
      head: [
        ['sphere', c, [0, 0, 0], [0.34, 0.31, 0.3]],
        ['sphere', c, [-0.23, 0.26, 0.02], [0.11, 0.11, 0.07]], ['sphere', c, [0.23, 0.26, 0.02], [0.11, 0.11, 0.07]],
        ['sphere', 0xf3b9c0, [-0.23, 0.26, -0.04], [0.06, 0.06, 0.03]], ['sphere', 0xf3b9c0, [0.23, 0.26, -0.04], [0.06, 0.06, 0.03]],
        ['sphere', 0xfffaf0, [0, -0.08, -0.27], [0.16, 0.13, 0.12]],
        ['sphere', dark, [0, -0.02, -0.38], [0.06, 0.045, 0.04]],
        ...eyes(0.07, -0.26, 0.13, 0.06),
      ],
      armL: limb(c, 0.36, 0.11, c, 0.12), armR: limb(c, 0.36, 0.11, c, 0.12),
      legL: [['cyl', c, [0, -0.2, 0], [0.14, 0.4, 0.15]], ['sphere', c, [0, -0.4, -0.06], [0.16, 0.08, 0.2]]],
      legR: [['cyl', c, [0, -0.2, 0], [0.14, 0.4, 0.15]], ['sphere', c, [0, -0.4, -0.06], [0.16, 0.08, 0.2]]],
    }),
  },

  yeti: {
    name: 'Yeti', colors: [0xa9d4f5, 0xc6b3f2, 0xa8ecd0, 0xcfd6de], defaultHat: 'none',
    layout: { hipY: 0.46, legX: 0.2, shoulderY: 1.08, shoulderX: 0.46, headY: 1.36, neckY: 1.12, hatY: 0.34, headR: 0.34 },
    parts: (c) => ({
      torso: [
        ['sphere', c, [0, 0.78, 0.02], [0.5, 0.5, 0.4]],
        ['cone', white, [-0.3, 1.06, 0], [0.1, 0.22, 0.1], [0, 0, 0.5]], ['cone', white, [0.3, 1.06, 0], [0.1, 0.22, 0.1], [0, 0, -0.5]],
        ['sphere', 0xe9f4ff, [0, 0.7, -0.2], [0.26, 0.3, 0.2]],
      ],
      head: [
        ['sphere', c, [0, 0, 0], [0.36, 0.32, 0.32]],
        ['sphere', 0xe9f4ff, [0, -0.02, -0.12], [0.26, 0.24, 0.2]],
        ...eyes(0.06, -0.3, 0.12, 0.075),
        ['sphere', 0x5a6b8c, [0, -0.06, -0.31], [0.05, 0.035, 0.03]],
        ['box', dark, [0, -0.15, -0.3], [0.14, 0.03, 0.02]],
        ['cone', white, [-0.05, -0.15, -0.3], [0.025, 0.07, 0.02], [Math.PI, 0, 0]], ['cone', white, [0.05, -0.15, -0.3], [0.025, 0.07, 0.02], [Math.PI, 0, 0]],
        ['cone', c, [-0.12, 0.3, 0], [0.09, 0.2, 0.09], [0, 0, 0.3]], ['cone', c, [0.12, 0.3, 0], [0.09, 0.2, 0.09], [0, 0, -0.3]], ['cone', c, [0, 0.33, 0], [0.09, 0.22, 0.09]],
      ],
      armL: limb(c, 0.5, 0.13, 0xe9f4ff, 0.13), armR: limb(c, 0.5, 0.13, 0xe9f4ff, 0.13),
      legL: [['cyl', c, [0, -0.2, 0], [0.16, 0.4, 0.16]], ['box', 0xe9f4ff, [0, -0.43, -0.07], [0.26, 0.12, 0.36]]],
      legR: [['cyl', c, [0, -0.2, 0], [0.16, 0.4, 0.16]], ['box', 0xe9f4ff, [0, -0.43, -0.07], [0.26, 0.12, 0.36]]],
    }),
  },
};

// ---------- hats and scarves (the unlock slots) ----------
// Hat shapes are relative to the top of the head. Colors are fixed so hats look the same on everyone.
export const HATS = {
  none: { name: 'No hat', shapes: () => [] },
  beanie: { name: 'Beanie', shapes: (r) => [
    ['hemi', 0x3b7ddd, [0, -0.05, 0], [r * 1.03, r * 0.9, r * 1.03]],
    ['torus', white, [0, -0.02, 0], [r * 0.98, r * 0.98, 0.35], [Math.PI / 2, 0, 0]],
    ['sphere', white, [0, r * 0.9 - 0.02, 0], 0.1]] },
  santa: { name: 'Santa hat', shapes: (r) => [
    ['cone', 0xd8343a, [0, r * 0.55, 0.05], [r * 0.95, r * 1.3, r * 0.95], [0.25, 0, 0]],
    ['torus', white, [0, -0.01, 0], [r * 0.98, r * 0.98, 0.4], [Math.PI / 2, 0, 0]],
    ['sphere', white, [0, r * 1.1, 0.25], 0.1]] },
  elfcap: { name: 'Elf cap', shapes: (r) => [
    ['cone', 0x2fa84f, [0, r * 0.6, 0.1], [r * 0.95, r * 1.4, r * 0.95], [0.4, 0, 0]],
    ['torus', 0xffd34d, [0, -0.01, 0], [r * 0.98, r * 0.98, 0.32], [Math.PI / 2, 0, 0]],
    ['sphere', 0xffd34d, [0, r * 1.2, 0.4], 0.075]] },
  antlers: { name: 'Antlers', shapes: (r) => [-1, 1].flatMap((s) => [
    ['cyl', 0x8a5a2b, [s * r * 0.55, r * 0.45, 0], [0.03, r * 0.9, 0.03], [0, 0, -s * 0.35]],
    ['cyl', 0x8a5a2b, [s * r * 0.8, r * 0.7, 0], [0.025, r * 0.45, 0.025], [0, 0, -s * 1.1]],
    ['cyl', 0x8a5a2b, [s * r * 0.64, r * 0.95, 0], [0.025, r * 0.4, 0.025], [0, 0, s * 0.4]]]) },
  crown: { name: 'Crown', shapes: (r) => [
    ['cyl', 0xffc928, [0, 0.07, 0], [r * 0.7, 0.16, r * 0.7]],
    ...[0, 1, 2, 3, 4].map((i) => ['cone', 0xffc928, [Math.sin(i * 1.2566) * r * 0.62, 0.22, Math.cos(i * 1.2566) * r * 0.62], [0.07, 0.2, 0.07]]),
    ['sphere', 0xe83a5a, [0, 0.08, -r * 0.7], 0.045]] },
  tophat: { name: 'Top hat', shapes: (r) => [
    ['cyl', 0x1c1c26, [0, -0.02, 0], [r * 1.0, 0.04, r * 1.0]],
    ['cyl', 0x1c1c26, [0, 0.19, 0], [r * 0.68, 0.4, r * 0.68]],
    ['cyl', 0xd8343a, [0, 0.07, 0], [r * 0.69, 0.08, r * 0.69]]] },
};

export const SCARVES = {
  none: { name: 'No scarf', colors: null },
  red: { name: 'Red scarf', colors: [0xd8343a, 0xd8343a] },
  green: { name: 'Green scarf', colors: [0x2fa84f, 0x2fa84f] },
  blue: { name: 'Blue scarf', colors: [0x3b7ddd, 0x3b7ddd] },
  candy: { name: 'Candy stripe', colors: [0xd8343a, 0xffffff] },
  gold: { name: 'Golden scarf', colors: [0xffc928, 0xffe27a] },
  rainbow: { name: 'Rainbow scarf', colors: [0xff5a5a, 0xffd34d, 0x4dd16b, 0x4da6ff, 0xb05aff] },
};

function scarfShapes(colors, r) {
  const shapes = [];
  const n = colors.length;
  for (let i = 0; i < 4; i++) {
    shapes.push(['torus', colors[i % n], [0, 0, 0], [r * 0.82, r * 0.82, 0.62 + 0 * i], [Math.PI / 2, 0, 0]]);
    break;
  }
  // stripes around the neck ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    shapes.push(['sphere', colors[i % n], [Math.sin(a) * r * 0.82, 0, Math.cos(a) * r * 0.82], [0.07, 0.07, 0.07]]);
  }
  return shapes;
}
function scarfTail(colors) {
  const shapes = [];
  const n = colors.length;
  for (let i = 0; i < 4; i++) shapes.push(['box', colors[i % n], [0, -0.07 - i * 0.1, 0], [0.12, 0.11, 0.025]]);
  return shapes;
}

// ---------- the rig ----------
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));

/**
 * @param {string} id one of Object.keys(AVATARS)
 * @param {{colorIndex?:number, hat?:string, scarf?:string}} style
 */
export function createAvatar(id, style = {}) {
  const def = AVATARS[id];
  if (!def) throw new Error(`Unknown avatar: ${id}`);
  const L = def.layout;

  const object = new THREE.Group();
  object.name = `avatar-${id}`;
  const shadow = blobShadow(0.7);
  object.add(shadow);
  const pose = new THREE.Group(); // gets squash, lean, flip
  object.add(pose);

  const torso = new THREE.Group(); pose.add(torso);
  const head = new THREE.Group(); head.position.set(0, L.headY, 0); pose.add(head);
  const armL = new THREE.Group(); armL.position.set(-L.shoulderX, L.shoulderY, 0); pose.add(armL);
  const armR = new THREE.Group(); armR.position.set(L.shoulderX, L.shoulderY, 0); pose.add(armR);
  const legL = new THREE.Group(); legL.position.set(-L.legX, L.hipY, 0); pose.add(legL);
  const legR = new THREE.Group(); legR.position.set(L.legX, L.hipY, 0); pose.add(legR);
  const hatSlot = new THREE.Group(); hatSlot.position.set(0, L.hatY, 0); head.add(hatSlot);
  const scarfSlot = new THREE.Group(); scarfSlot.position.set(0, L.neckY, 0); pose.add(scarfSlot);
  const scarfTailSlot = new THREE.Group(); scarfTailSlot.position.set(0.12, -0.02, L.headR * 0.8); scarfSlot.add(scarfTailSlot);

  // dizzy stars shown after a crash
  const dizzy = new THREE.Group();
  dizzy.position.set(0, L.headY + L.headR + 0.35, 0);
  dizzy.add(build([0, 1, 2].map((i) => ['sphere', 0xffd93d, [Math.sin(i * 2.094) * 0.3, 0, Math.cos(i * 2.094) * 0.3], [0.07, 0.07, 0.03], [0, 0, 0], 'glow'])));
  dizzy.visible = false;
  pose.add(dizzy);

  // shield bubble for the cocoa shield power-up
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  bubble.scale.set(0.85, 1.0, 0.85);
  bubble.position.y = 0.78;
  bubble.visible = false;
  object.add(bubble);

  const st = { colorIndex: 0, hat: def.defaultHat, scarf: 'none' };

  function setStyle(next = {}) {
    Object.assign(st, next);
    st.colorIndex = ((st.colorIndex % def.colors.length) + def.colors.length) % def.colors.length;
    if (!HATS[st.hat]) st.hat = 'none';
    if (!SCARVES[st.scarf]) st.scarf = 'none';
    const p = def.parts(def.colors[st.colorIndex]);
    for (const [grp, key] of [[torso, 'torso'], [head, 'head'], [armL, 'armL'], [armR, 'armR'], [legL, 'legL'], [legR, 'legR']]) {
      // keep the hat slot, which lives under head
      for (const ch of [...grp.children]) {
        if (ch === hatSlot) continue;
        if (ch.name === 'part') { grp.remove(ch); ch.traverse((o) => o.geometry?.dispose()); }
      }
      const part = build(p[key]);
      part.name = 'part';
      grp.add(part);
    }
    clear(hatSlot);
    hatSlot.add(build(HATS[st.hat].shapes(L.headR)));
    clear(scarfTailSlot);
    for (const ch of [...scarfSlot.children]) if (ch !== scarfTailSlot) { scarfSlot.remove(ch); ch.traverse((o) => o.geometry?.dispose()); }
    const sc = SCARVES[st.scarf].colors;
    scarfTailSlot.visible = !!sc;
    if (sc) {
      scarfSlot.add(build(scarfShapes(sc, L.headR)));
      scarfTailSlot.add(build(scarfTail(sc)));
    }
  }
  setStyle(style);

  // ---------- animation ----------
  let anim = 'idle', t = Math.random() * 10, animT = 0;
  const cur = { legL: 0, legR: 0, armL: 0, armR: 0, y: 0, pitch: 0, sy: 1, armZ: 0 };

  function setAnim(name, { restart = false } = {}) {
    if (name === anim && !restart) return;
    anim = name; animT = 0;
    dizzy.visible = name === 'crash';
  }

  function update(dt, speed = 1) {
    t += dt; animT += dt;
    const g = { legL: 0, legR: 0, armL: 0, armR: 0, y: 0, pitch: 0, sy: 1, armZ: 0 };
    let k = 16;
    let flip = 0;
    switch (anim) {
      case 'run': {
        const c = t * 9 * Math.max(0.6, speed);
        g.legL = Math.sin(c) * 0.95; g.legR = -g.legL;
        g.armL = -Math.sin(c) * 0.8; g.armR = -g.armL;
        g.y = Math.abs(Math.sin(c)) * 0.07; g.pitch = -0.14;
        break;
      }
      case 'jump':
        g.legL = 0.9; g.legR = -0.5; g.armL = 2.5; g.armR = 2.5; g.armZ = 0.35; g.pitch = -0.06; g.sy = 1.04; k = 22;
        break;
      case 'duck': {
        const c = t * 14;
        g.legL = 1.0 + Math.sin(c) * 0.25; g.legR = 1.0 - Math.sin(c) * 0.25;
        g.armL = -1.0; g.armR = -1.0; g.pitch = -0.55; g.sy = 0.58; g.y = -0.02; k = 22;
        break;
      }
      case 'crash': {
        const u = animT / 0.75;
        flip = -(Math.PI * 2 - 0.95) * ease(u);
        g.y = Math.sin(Math.PI * Math.min(1, u)) * 1.1 - 0.28 * ease((animT - 0.5) / 0.3);
        g.legL = 2.2; g.legR = 2.6; g.armL = 2.6; g.armR = 2.2 + Math.sin(t * 8) * 0.25;
        g.armZ = 0.5; k = 40;
        break;
      }
      case 'cheer': {
        const c = t * 7;
        g.y = Math.abs(Math.sin(c)) * 0.32;
        g.armL = 2.9 + Math.sin(c * 2) * 0.35; g.armR = 2.9 - Math.sin(c * 2) * 0.35; g.armZ = 0.3;
        g.legL = Math.sin(c) * 0.25; g.legR = -g.legL; g.sy = 1 + Math.sin(c * 2 + 1) * 0.03;
        break;
      }
      default: { // idle
        g.armL = Math.sin(t * 2) * 0.06; g.armR = -g.armL; g.sy = 1 + Math.sin(t * 2.4) * 0.015;
        g.pitch = Math.sin(t * 1.3) * 0.02;
      }
    }
    for (const key in cur) cur[key] = damp(cur[key], g[key], k, dt);

    legL.rotation.x = cur.legL; legR.rotation.x = cur.legR;
    armL.rotation.x = cur.armL; armR.rotation.x = cur.armR;
    armL.rotation.z = -cur.armZ; armR.rotation.z = cur.armZ;
    pose.position.y = cur.y;
    pose.scale.y = cur.sy;
    pose.rotation.x = anim === 'crash' ? flip : cur.pitch;
    head.rotation.x = anim === 'crash' ? 0.3 : 0;
    head.rotation.z = anim === 'crash' ? Math.sin(t * 6) * 0.15 : 0;
    scarfTailSlot.rotation.x = 0.25 + Math.sin(t * 10 * Math.max(0.5, speed)) * (anim === 'run' ? 0.5 : 0.1);
    shadow.scale.setScalar(anim === 'jump' ? 0.75 : anim === 'crash' ? 1.2 : 1);
    if (dizzy.visible) dizzy.rotation.y += dt * 5;
    if (bubble.visible) bubble.scale.set(0.85 + Math.sin(t * 6) * 0.02, 1.0, 0.85);
  }

  return {
    id, object, update, setAnim, setStyle,
    getStyle: () => ({ ...st }),
    getAnim: () => anim,
    setShield: (on) => { bubble.visible = !!on; },
    /** Hitbox the game can use: width and current height. */
    getBox: () => ({ halfWidth: AVATAR_BOX.halfWidth, height: anim === 'duck' ? AVATAR_BOX.duckingHeight : AVATAR_BOX.standingHeight }),
    dispose() { object.traverse((o) => o.geometry?.dispose()); },
  };
}
