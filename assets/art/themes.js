// Track themes. Only 'northpole' is built for phase 5; the other two ids are reserved for phase 7.
//
//   const theme = createTheme('northpole');
//   theme.apply(scene);                              // sky, fog, lights (adds a group you can remove with theme.remove(scene))
//   tile = theme.createTile(index, { trackCenters: [0] });   // or [-4.2, 4.2] for two players
//   tile.position.z = -index * theme.tileLength;     // tiles run from z=0 toward -z
//   theme.update(dt, speed, camera);                 // falling snow + sky drift; call every frame
//
// Each tile is two draw calls (lit + glow), so 6-8 live tiles are cheap.
import { THREE, Collector, rng } from './util.js';
import { LANE_W } from './props.js';

const GOLD = 0xffc928;

function pine(c, x, z, s, r) {
  const layers = 4;
  const out = [['cyl', 0x6b4423, [x, 0.5 * s, z], [0.18 * s, 1.0 * s, 0.18 * s]]];
  for (let i = 0; i < layers; i++) {
    const w = (1.5 - i * 0.32) * s;
    out.push(['cone', i % 2 ? 0x2f8f46 : 0x267a3c, [x, (1.2 + i * 0.85) * s, z], [w, 1.3 * s, w]]);
    out.push(['sphere', 0xffffff, [x, (1.55 + i * 0.85) * s, z], [w * 0.55, 0.1 * s, w * 0.55]]);
  }
  out.push(['sphere', GOLD, [x, (1.2 + layers * 0.85) * s + 0.1, z], 0.14 * s, [0, 0, 0], 'glow']);
  // a few lights
  for (let i = 0; i < 6; i++) {
    const a = r() * 6.28, h = 1.1 + r() * 2.4;
    const rad = Math.max(0.2, (1.4 - (h / 3.6) * 1.3) * s * 0.9);
    out.push(['sphere', [0xff5a5a, 0xffd34d, 0x4da6ff, 0xff9ad0][i % 4], [x + Math.sin(a) * rad, h * s, z + Math.cos(a) * rad], 0.07 * s, [0, 0, 0], 'glow']);
  }
  void c;
  return out;
}

function house(x, z, s, r) {
  const wall = [0xd9774a, 0xe0a458, 0x7aa6c9, 0xc9708f][Math.floor(r() * 4)];
  const out = [
    ['box', wall, [0, 1.4, 0], [4.2, 2.8, 3.6]],
    ['box', 0xb23a3a, [-0.0, 3.3, -0.95], [4.7, 0.2, 2.2], [0.62, 0, 0]],
    ['box', 0xb23a3a, [0.0, 3.3, 0.95], [4.7, 0.2, 2.2], [-0.62, 0, 0]],
    ['box', 0xffffff, [0, 3.45, -0.98], [4.8, 0.14, 2.2], [0.62, 0, 0]],
    ['box', 0xffffff, [0, 3.45, 0.98], [4.8, 0.14, 2.2], [-0.62, 0, 0]],
    ['box', 0x8a4b2a, [1.3, 3.8, 0.2], [0.5, 1.2, 0.5]], ['box', 0xffffff, [1.3, 4.45, 0.2], [0.6, 0.12, 0.6]],
    // front (+z) door and windows
    ['box', 0x6b3a1e, [0, 0.8, 1.81], [0.9, 1.6, 0.1]],
    ['torus', 0x2f8f46, [0, 1.35, 1.9], [0.28, 0.28, 0.5]], ['sphere', 0xd8343a, [0, 1.07, 1.92], 0.07],
    ['box', 0xffe9a0, [-1.3, 1.6, 1.81], [0.8, 0.8, 0.1], [0, 0, 0], 'glow'], ['box', 0xffe9a0, [1.3, 1.6, 1.81], [0.8, 0.8, 0.1], [0, 0, 0], 'glow'],
    ['box', 0xffffff, [-1.3, 1.18, 1.86], [0.95, 0.1, 0.16]], ['box', 0xffffff, [1.3, 1.18, 1.86], [0.95, 0.1, 0.16]],
  ];
  for (let i = 0; i < 9; i++) out.push(['sphere', [0xff5a5a, 0xffd34d, 0x4da6ff, 0x4dd16b][i % 4], [-1.9 + i * 0.475, 2.78, 1.86], 0.065, [0, 0, 0], 'glow']);
  return { shapes: out, ry: 0, s };
}

function lamp() {
  return [
    ['cyl', 0x3a3f55, [0, 1.3, 0], [0.07, 2.6, 0.07]],
    ['sphere', 0xfff0b0, [0, 2.7, 0], 0.22, [0, 0, 0], 'glow'],
    ['cone', 0xd8343a, [0, 2.98, 0], [0.26, 0.2, 0.26]],
    ['sphere', 0xffffff, [0, 3.12, 0], 0.08],
  ];
}
function candycane(h = 2.2) {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(['cyl', i % 2 ? 0xffffff : 0xd8343a, [0, ((i + 0.5) * h) / 8, 0], [0.11, h / 8 + 0.01, 0.11]]);
  out.push(['torus', 0xd8343a, [0.2, h, 0], [0.2, 0.2, 0.7], [0, 0, 0]]);
  return out;
}
function snowman() {
  return [
    ['sphere', 0xf4f8ff, [0, 0.55, 0], [0.55, 0.5, 0.5]], ['sphere', 0xf4f8ff, [0, 1.2, 0], [0.4, 0.38, 0.38]], ['sphere', 0xf4f8ff, [0, 1.7, 0], 0.3],
    ['cone', 0xff8a1f, [0, 1.7, 0.32], [0.06, 0.3, 0.06], [Math.PI / 2, 0, 0]],
    ['sphere', 0x2a2233, [-0.1, 1.78, 0.26], 0.04], ['sphere', 0x2a2233, [0.1, 1.78, 0.26], 0.04],
    ['cyl', 0x2fa84f, [0, 1.46, 0], [0.32, 0.09, 0.32]],
    ['cyl', 0x1c1c26, [0, 1.98, 0], [0.32, 0.05, 0.32]], ['cyl', 0x1c1c26, [0, 2.14, 0], [0.2, 0.28, 0.2]],
  ];
}
function giftStack(r) {
  const cols = [[0xd8343a, 0xffffff], [0x3b7ddd, GOLD], [0x2fa84f, 0xd8343a], [0x8e4fd1, 0xff9ad0]];
  const out = [];
  let y = 0;
  for (let i = 0; i < 3; i++) {
    const [b, rb] = cols[Math.floor(r() * cols.length)];
    const w = 1.6 - i * 0.35, h = 0.9 - i * 0.12;
    out.push(['box', b, [(r() - 0.5) * 0.2, y + h / 2, 0], [w, h, w]]);
    out.push(['box', rb, [0, y + h / 2, 0], [w + 0.02, h + 0.02, 0.18]], ['box', rb, [0, y + h / 2, 0], [0.18, h + 0.02, w + 0.02]]);
    y += h;
  }
  out.push(['sphere', cols[0][1], [0, y + 0.12, 0], [0.4, 0.2, 0.2]]);
  return out;
}

const Y = new THREE.Vector3(0, 1, 0);
function place(col, shapes, x, z, ry = 0, s = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), new THREE.Vector3(s, s, s));
  col.add(shapes, m);
}

function northPole() {
  const TILE = 40;
  const group = new THREE.Group();
  group.name = 'theme-northpole';

  // sky dome with a dusk gradient and stars
  const cv = document.createElement('canvas');
  cv.width = 16; cv.height = 256;
  const cx = cv.getContext('2d');
  const gr = cx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#1b2f6b'); gr.addColorStop(0.45, '#4a6fc0'); gr.addColorStop(0.75, '#a9c4f0'); gr.addColorStop(1, '#fbe3d0');
  cx.fillStyle = gr; cx.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(cv);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 16, 12), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  group.add(sky);

  const starsCol = new Collector();
  const sr = rng(77);
  for (let i = 0; i < 70; i++) {
    const a = sr() * 6.28, e = 0.25 + sr() * 0.7;
    const R = 140;
    starsCol.add([['sphere', 0xffffff, [Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R, -Math.abs(Math.cos(a) * Math.cos(e)) * R], 0.35 + sr() * 0.4, [0, 0, 0], 'glow']]);
  }
  const stars = starsCol.toGroup();
  stars.traverse((o) => { if (o.material) o.material = o.material.clone(), o.material.fog = false; });
  group.add(stars);

  // distant ridge of snowy hills, one merged mesh, follows the camera in z
  const hills = new Collector();
  const hr = rng(9);
  for (let i = 0; i < 24; i++) {
    const x = (i - 12) * 16 + hr() * 6, s = 14 + hr() * 14;
    hills.add([['sphere', i % 2 ? 0xe4ecfb : 0xd5e2f7, [x, -s * 0.35, -105 - hr() * 8], [s * 1.5, s, s * 0.8]]]);
  }
  const ridge = hills.toGroup();
  group.add(ridge);

  // falling snow
  const N = 260;
  const sp = new Float32Array(N * 3), sv = new Float32Array(N * 2);
  const snr = rng(3);
  for (let i = 0; i < N; i++) {
    sp[i * 3] = (snr() - 0.5) * 50; sp[i * 3 + 1] = snr() * 22; sp[i * 3 + 2] = -snr() * 60 + 8;
    sv[i * 2] = 1.2 + snr() * 1.6; sv[i * 2 + 1] = (snr() - 0.5) * 0.8;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  group.add(snow);

  const hemi = new THREE.HemisphereLight(0xe6efff, 0xdfe6f8, 2.3);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.5);
  sun.position.set(-6, 14, 8);
  group.add(hemi, sun);

  const api = {
    id: 'northpole', name: 'North Pole village', tileLength: TILE, laneWidth: LANE_W, group,
    fogColor: 0xc6d6f2, fogNear: 28, fogFar: 105,
    apply(scene) {
      scene.background = new THREE.Color(0xc6d6f2);
      scene.fog = new THREE.Fog(api.fogColor, api.fogNear, api.fogFar);
      scene.add(group);
    },
    remove(scene) { scene.remove(group); },

    /** One 40-long slab of world. trackCenters = x of each 3-lane track. */
    createTile(index, { trackCenters = [0] } = {}) {
      const r = rng(1000 + index * 7919);
      const col = new Collector();
      const half = LANE_W * 1.5;
      const minC = Math.min(...trackCenters), maxC = Math.max(...trackCenters);
      const zc = -TILE / 2;
      col.add([['box', 0xf2f6ff, [0, -0.06, zc], [160, 0.12, TILE]]]);
      for (const c of trackCenters) {
        col.add([['box', 0xdce8fb, [c, 0.012, zc], [half * 2 + 0.5, 0.03, TILE]]]);
        for (const e of [-1, 1]) col.add([['box', 0xc2d4f0, [c + e * (half + 0.3), 0.03, zc], [0.18, 0.08, TILE]]]);
        for (const lx of [-LANE_W / 2, LANE_W / 2]) {
          for (let d = 0; d < 10; d++) col.add([['box', 0xbcd0ee, [c + lx, 0.03, -d * 4 - 1.2], [0.07, 0.02, 1.6]]]);
        }
      }
      // decor on both outer sides
      for (const side of [-1, 1]) {
        const edge = side < 0 ? minC - half - 2.6 : maxC + half + 2.6;
        const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2; // houses face the track
        // lamps and candy canes along the edge
        for (let d = 0; d < 4; d++) {
          const z = -d * 10 - 2 - r() * 2;
          place(col, d % 2 ? lamp() : candycane(2 + r()), edge + side * 0.4, z, 0, 1);
        }
        // houses, one per ~20 units, offset so they don't line up on both sides
        for (let d = 0; d < 2; d++) {
          const h = house(0, 0, 1, r);
          place(col, h.shapes, edge + side * (5 + r() * 2.5), -d * 20 - 7 - r() * 6 - (side > 0 ? 3 : 0), ry, 1);
        }
        // trees, snowmen and gift stacks further out
        for (let d = 0; d < 9; d++) {
          const z = -r() * TILE, x = edge + side * (3 + r() * 20);
          const pick = r();
          if (Math.abs(x - edge) < 4.5 && z % 20 > -12) continue;
          if (pick < 0.7) place(col, pine(0, 0, 0, 0.8 + r() * 0.9, r), x, z);
          else if (pick < 0.85) place(col, snowman(), edge + side * (1.5 + r() * 2), z, -side * 0.5 * Math.PI * 0.5, 0.9);
          else place(col, giftStack(r), edge + side * (2 + r() * 3), z, r() * 3, 0.9);
        }
      }
      const g = col.toGroup();
      g.name = `tile-${index}`;
      return g;
    },

    /** Drift snow around the camera and keep the sky and hills with it. */
    update(dt, speed = 10, camera) {
      const p = sg.attributes.position.array;
      const cz = camera ? camera.position.z : 0, cxp = camera ? camera.position.x : 0;
      for (let i = 0; i < N; i++) {
        p[i * 3] += sv[i * 2 + 1] * dt;
        p[i * 3 + 1] -= sv[i * 2] * dt;
        p[i * 3 + 2] += speed * dt * 0.15;
        if (p[i * 3 + 1] < 0) { p[i * 3 + 1] = 20 + Math.random() * 4; p[i * 3] = cxp + (Math.random() - 0.5) * 50; }
        if (p[i * 3 + 2] > cz + 10) p[i * 3 + 2] = cz - 55;
      }
      sg.attributes.position.needsUpdate = true;
      sky.position.set(cxp, 0, cz);
      stars.position.set(cxp, 0, cz);
      ridge.position.z = cz;
      ridge.position.x = cxp;
    },
  };
  return api;
}

export const THEMES = { northpole: northPole };
export const THEME_INFO = {
  northpole: { name: 'North Pole village', built: true, unlockLevel: 1 },
  candyforest: { name: 'Candy Cane Forest', built: false, unlockLevel: 6 },
  aurora: { name: 'Northern Lights Night', built: false, unlockLevel: 10 },
};
export function createTheme(id = 'northpole') {
  if (!THEMES[id]) throw new Error(`Theme not built yet: ${id}`);
  return THEMES[id]();
}
