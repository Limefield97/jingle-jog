// Three.js scene: one track per player side by side, sharing a camera and horizon.
// The sim owns distance; here we convert it to z (the world scrolls toward the camera).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { THEMES, DEFAULT_THEME } from '../art/themes.js';
import { createProp } from '../art/props.js';
import { createAvatar } from '../art/avatars.js';

const G = CONFIG.game;
const TRACK_W = G.laneWidth * 3 + 0.8;
const TILE = 6, TRACK_LEN = 130;

function groundTexture(theme) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = theme.ground; x.fillRect(0, 0, 256, 256);
  x.fillStyle = theme.line;
  for (const f of [1 / 3, 2 / 3]) { const px = f * 256; for (let y = 0; y < 256; y += 64) x.fillRect(px - 3, y + 8, 6, 36); }
  x.fillRect(0, 0, 256, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, TRACK_LEN / TILE);
  t.anisotropy = 4;
  return t;
}

export function createWorld(canvas, themeId = DEFAULT_THEME) {
  const theme = THEMES[themeId];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.fog, 30, 95);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9bb8d8, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-4, 10, 6); scene.add(sun);

  const groundTex = groundTexture(theme);
  const groundMat = new THREE.MeshLambertMaterial({ map: groundTex });
  const snowMat = new THREE.MeshLambertMaterial({ color: theme.side });
  const shadowGeo = new THREE.CircleGeometry(0.5, 16);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1a2a44, transparent: true, opacity: 0.25, depthWrite: false });
  const bursts = [];
  const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  const link = new THREE.Line(linkGeo, new THREE.LineDashedMaterial({ color: 0xffd34d, dashSize: 0.25, gapSize: 0.18 }));
  link.visible = false; link.frustumCulled = false; scene.add(link);
  let tracks = [];

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  function build(n) {
    tracks.forEach((t) => scene.remove(t.group));
    tracks = [];
    const xs = n === 1 ? [0] : [-(TRACK_W / 2 + 0.6), TRACK_W / 2 + 0.6];
    xs.forEach((ox, i) => {
      const group = new THREE.Group(); group.position.x = ox; scene.add(group);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, TRACK_LEN), groundMat);
      ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 12 - TRACK_LEN / 2); group.add(ground);
      // Snow banks along both edges.
      for (const sx of [-1, 1]) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, TRACK_LEN), snowMat);
        bank.position.set(sx * (TRACK_W / 2 + 0.25), 0.2, 12 - TRACK_LEN / 2); group.add(bank);
      }
      // Scrolling trees on the outer sides only.
      const trees = [];
      const sides = n === 1 ? [-1, 1] : [i === 0 ? -1 : 1];
      for (const sx of sides) for (let k = 0; k < 9; k++) {
        const tr = createProp('tree'); tr.userData.k = k; tr.userData.sx = sx;
        tr.position.x = sx * (TRACK_W / 2 + 2.2 + (k % 2) * 1.2); tr.scale.setScalar(0.9 + (k % 3) * 0.2);
        group.add(tr); trees.push(tr);
      }
      const avatar = createAvatar(i === 0 ? 'elf' : 'snowman', { color: i === 0 ? 0x3a8dde : 0xe0559f });
      group.add(avatar.object);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; group.add(shadow);
      const bank = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowMat); bank.visible = false; group.add(bank);
      tracks.push({ group, avatar, shadow, bank, trees, meshes: new Map(), x: ox });
    });
    // Camera framing.
    if (n === 1) { camera.position.set(0, 5.6, 9.5); camera.lookAt(0, 0.8, -10); }
    else { camera.position.set(0, 7.6, 13.5); camera.lookAt(0, 0.6, -10); }
  }

  function burst(ti, x, y) {
    const t = tracks[ti]; if (!t) return;
    for (let i = 0; i < 8; i++) {
      const p = createProp(i % 3 === 0 ? 'golden' : 'present'); p.scale.setScalar(0.6);
      p.position.set(x, y + 1, 0); t.group.add(p);
      bursts.push({ obj: p, group: t.group, vx: (Math.random() - 0.5) * 6, vy: 4 + Math.random() * 4, vz: -2 + Math.random() * 6, life: 1.2 });
    }
  }

  function confetti() { for (let k = 0; k < tracks.length; k++) for (let j = 0; j < 4; j++) burst(k, (Math.random() - 0.5) * 5, 0.5); }

  // opts.link: draw a dotted link between the two runners while they share a lane.
  function render(sims, dt, opts = {}) {
    link.visible = false;
    if (opts.link && tracks.length === 2 && sims.length === 2 && sims.every((s) => s.state === 'running') && sims[0].runner.lane === sims[1].runner.lane) {
      const a = tracks[0].avatar.object.position, b = tracks[1].avatar.object.position;
      const p = link.geometry.attributes.position;
      p.setXYZ(0, tracks[0].x + a.x, a.y + 1.1, 0); p.setXYZ(1, tracks[1].x + b.x, b.y + 1.1, 0); p.needsUpdate = true;
      link.computeLineDistances(); link.visible = true;
    }
    for (let i = 0; i < sims.length; i++) {
      const sim = sims[i], t = tracks[i]; if (!t) continue;
      const r = sim.runner;
      groundTex.offset.y = sim.dist / TILE;
      // Trees loop along the track.
      const span = 9 * 12;
      for (const tr of t.trees) {
        const z = 12 - ((((tr.userData.k * 12 - sim.dist) % span) + span) % span) * (TRACK_LEN / span);
        tr.position.z = z;
      }
      // Entities.
      const seen = new Set();
      for (const e of sim.entities) {
        if (e.taken || e.dead) continue;
        const z = -(e.dist - sim.dist);
        if (z < -G.spawnAhead - 5 || z > 12) continue;
        seen.add(e.id);
        let m = t.meshes.get(e.id);
        if (!m) { m = createProp(e.type); t.meshes.set(e.id, m); t.group.add(m); }
        m.position.set(e.lane * G.laneWidth, m.userData.spin ? (e.air ? 2.1 : (m.userData.height ?? 0.7)) : 0, z);
        if (m.userData.spin) m.rotation.y += dt * 2.5;
      }
      for (const [id, m] of t.meshes) if (!seen.has(id)) { t.group.remove(m); t.meshes.delete(id); }
      // Runner.
      t.avatar.object.position.set(r.x, r.y, 0);
      t.avatar.update({ speed: sim.speed, y: r.y, ducking: r.ducking, crashed: r.crashed, crashT: r.crashT, stumble: r.stumbleT > 0, cheer: sim.state === 'crashed' && r.crashT > 1 }, dt);
      t.shadow.position.set(r.x, 0.02, 0);
      t.shadow.scale.setScalar(Math.max(0.4, 1.2 - r.y * 0.4));
      t.bank.visible = r.crashed; if (r.crashed) { t.bank.position.set(r.x, -0.1, 0.2); t.bank.scale.setScalar(Math.min(r.crashT * 3, 1)); }
      t.avatar.object.visible = true;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.life -= dt; b.vy -= 12 * dt;
      b.obj.position.x += b.vx * dt; b.obj.position.y += b.vy * dt; b.obj.position.z += b.vz * dt; b.obj.rotation.y += dt * 6;
      if (b.life <= 0 || b.obj.position.y < 0) { b.group.remove(b.obj); bursts.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  return { build, render, burst, confetti, resize, get trackCount() { return tracks.length; } };
}
