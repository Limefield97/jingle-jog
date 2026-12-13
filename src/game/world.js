// Three.js scene: one track per player side by side, sharing a camera, tiles and horizon.
// The sim owns distance; here we convert it to z (the world scrolls toward the camera).
// Art and props come from assets/ (see assets/README.md).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { ART, AVATAR_LIST } from '../../assets/manifest.js';

const G = CONFIG.game;
const TILES = 5;
const hashId = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const PICK = { shield: 'powerCocoa', magnet: 'powerMagnet', double: 'powerJingle', sleigh: 'powerSleigh', angel: 'powerAngel', star: 'star' };
const JUMP_PROPS = ['log', 'snowdrift', 'toytrain'], DUCK_PROPS = ['garland', 'candyarch', 'lowbranch'];

function makeProp(e) {
  const n = hashId(e.id);
  switch (e.type) {
    case 'present': return ART.createProp('present', { variant: n % 6 });
    case 'golden': return ART.createProp('present', { golden: true });
    case 'gift': { const p = ART.createProp('present', { golden: true }); p.object.scale.setScalar(1.7); return p; }
    case 'log': return ART.createProp(JUMP_PROPS[n % 3]);
    case 'garland': return ART.createProp(DUCK_PROPS[n % 3]);
    case 'reindeer': return ART.createProp('reindeer');
    default: return ART.createProp(PICK[e.type] || 'present');
  }
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  const theme = ART.createTheme('northpole');
  theme.apply(scene);

  const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  const link = new THREE.Line(linkGeo, new THREE.LineDashedMaterial({ color: 0xffb3d9, dashSize: 0.25, gapSize: 0.18 }));
  link.visible = false; link.frustumCulled = false; scene.add(link);

  let tracks = [], tiles = [];

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // styles: [{avatar: id, color: 0..3}] per player
  function build(n, styles = []) {
    tracks.forEach((t) => scene.remove(t.group)); tiles.forEach((t) => scene.remove(t));
    tracks = []; tiles = [];
    const centers = n === 1 ? [0] : [-4.4, 4.4];
    for (let i = 0; i < TILES; i++) { const t = theme.createTile(i, { trackCenters: centers }); scene.add(t); tiles.push(t); }
    centers.forEach((cx, i) => {
      const group = new THREE.Group(); group.position.x = cx; scene.add(group);
      const st = styles[i] || { avatar: AVATAR_LIST[i % AVATAR_LIST.length].id, color: i };
      const avatar = ART.createAvatar(st.avatar, { colorIndex: st.color, scarf: ['candy', 'green'][i % 2] });
      avatar.object.rotation.y = 0; group.add(avatar.object);
      tracks.push({ group, avatar, anim: '', meshes: new Map(), fx: [], bank: null, sleigh: null, cx });
    });
    if (n === 1) { camera.position.set(0, 5.4, 9.5); camera.lookAt(0, 0.9, -10); }
    else { camera.position.set(0, 7.6, 13.5); camera.lookAt(0, 0.6, -10); }
  }

  // Little effects: 'sparkle' | 'puff' | 'burst' | 'confetti'
  function fx(ti, kind, x = 0, y = 1, z = 0) {
    const t = tracks[ti]; if (!t) return;
    const e = kind === 'sparkle' ? ART.createSparkle() : kind === 'puff' ? ART.createSnowPuff() : kind === 'burst' ? ART.createPresentBurst() : ART.createConfetti();
    e.object.position.set(x, y, z); t.group.add(e.object); t.fx.push(e);
  }
  function confetti() { tracks.forEach((_, i) => fx(i, 'confetti', 0, 2, 0)); }

  function render(sims, dt, opts = {}) {
    const lead = sims.find((s) => s.state === 'running') || sims[0];
    const scrollSpeed = lead ? lead.speed : 8;
    tiles.forEach((tile, k) => { /* positioned below */ });
    if (lead) {
      const L = theme.tileLength, base = Math.floor(lead.dist / L);
      for (let n = base - 1; n < base - 1 + TILES; n++) {
        const tile = tiles[((n % TILES) + TILES) % TILES];
        tile.position.z = lead.dist - n * L;
      }
    }
    theme.update(dt, scrollSpeed, camera);

    link.visible = false;
    if (opts.link && tracks.length === 2 && sims.length === 2 && sims.every((s) => s.state === 'running' && !s.sleigh) && sims[0].runner.lane === sims[1].runner.lane) {
      const a = tracks[0].avatar.object.position, b = tracks[1].avatar.object.position;
      const p = link.geometry.attributes.position;
      p.setXYZ(0, tracks[0].cx + a.x, a.y + 1.1, 0); p.setXYZ(1, tracks[1].cx + b.x, b.y + 1.1, 0); p.needsUpdate = true;
      link.computeLineDistances(); link.visible = true;
    }

    for (let i = 0; i < sims.length; i++) {
      const sim = sims[i], t = tracks[i]; if (!t) continue;
      const r = sim.runner, flying = !!sim.sleigh, down = sim.state === 'crashed';
      // Entities.
      const seen = new Set();
      for (const e of sim.entities) {
        if (e.taken || e.dead || down) continue;
        const z = -(e.dist - sim.dist);
        if (z < -G.spawnAhead - 5 || z > 12) continue;
        seen.add(e.id);
        let m = t.meshes.get(e.id);
        if (!m) { m = makeProp(e); t.meshes.set(e.id, m); t.group.add(m.object); m.object.position.x = e.lane * G.laneWidth; }
        const tx = e.lane * G.laneWidth;
        m.object.position.x += (tx - m.object.position.x) * Math.min(1, dt * 12 + (dt === 0 ? 1 : 0));
        m.object.position.z = z;
        m.object.position.y = e.type === 'star' ? e.alt + 0.8 : e.air ? 1.4 : 0;
        m.object.visible = flying ? e.type === 'star' : true;
        if (m.update) m.update(dt);
      }
      for (const [id, m] of t.meshes) if (!seen.has(id)) { t.group.remove(m.object); t.meshes.delete(id); }

      // Sleigh.
      if (flying && !t.sleigh) { t.sleigh = ART.createSleigh(); t.group.add(t.sleigh.object); }
      if (!flying && t.sleigh) { t.group.remove(t.sleigh.object); t.sleigh = null; }
      // Runner.
      const av = t.avatar, obj = av.object;
      if (t.sleigh) {
        t.sleigh.object.position.set(r.x, r.y, 0); t.sleigh.update(dt);
        obj.position.set(r.x + t.sleigh.seat.x, r.y + t.sleigh.seat.y, t.sleigh.seat.z);
      } else obj.position.set(r.x, r.y, 0);
      const anim = down ? 'crash' : flying ? 'cheer' : r.y > 0.05 ? 'jump' : r.ducking ? 'duck' : 'run';
      if (anim !== t.anim) { av.setAnim(anim); t.anim = anim; }
      av.update(dt, sim.speed / G.startSpeed);
      av.setShield(!!(sim.power && sim.power.type === 'shield'));
      // Gentle crash: soft snowbank, puff of snow, little presents tumbling out.
      if (down && !t.bank) {
        t.bank = ART.createProp('snowbank'); t.bank.object.position.set(r.x, 0, 0.2); t.group.add(t.bank.object);
        fx(i, 'puff', r.x, 0.6, 0); fx(i, 'burst', r.x, 0.8, 0);
      } else if (!down && t.bank) { t.group.remove(t.bank.object); t.bank = null; }
      for (let k = t.fx.length - 1; k >= 0; k--) { const e = t.fx[k]; e.update(dt); if (e.done) { t.group.remove(e.object); t.fx.splice(k, 1); } }
    }
    renderer.render(scene, camera);
  }

  return { build, render, fx, confetti, resize, get trackCount() { return tracks.length; } };
}
