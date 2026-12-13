// Open http://localhost:5173/assets/preview.html after `npm start`.
// Browse avatars, props, the North Pole track and every sound. Not used by the game.
import * as THREE from 'three';
import { ART, AVATAR_LIST, HAT_LIST, SCARF_LIST, PROP_INFO, createAudio, SFX_NAMES, LANE_W } from './manifest.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const theme = ART.createTheme('northpole');
theme.apply(scene);
const clock = new THREE.Timer();
const ui = document.getElementById('ui');
const updaters = [];
let content = new THREE.Group();
scene.add(content);
let view = q.get('view') || 'avatars';
let anim = q.get('anim') || 'run';
let hat = q.get('hat') || 'none', scarf = q.get('scarf') || 'none', colorIndex = Number(q.get('color') || 0);

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function clearContent() { scene.remove(content); content = new THREE.Group(); scene.add(content); updaters.length = 0; }

const ground = new THREE.Mesh(new THREE.BoxGeometry(80, 0.1, 40), new THREE.MeshLambertMaterial({ color: 0xeef3ff }));
ground.position.y = -0.05;

function showAvatars() {
  clearContent(); content.add(ground);
  AVATAR_LIST.forEach((a, i) => {
    const av = ART.createAvatar(a.id, { colorIndex, hat: hat === 'default' ? a.defaultHat : hat, scarf });
    av.object.position.set((i - 2.5) * 1.9, 0, 0);
    av.object.rotation.y = Math.PI - 0.35; // turned toward the camera for display
    av.setAnim(anim);
    content.add(av.object);
    updaters.push((dt) => av.update(dt, 1));
  });
  camera.position.set(0, 2.2, 7.5); camera.lookAt(0, 0.9, 0);
}
function showColors() {
  clearContent(); content.add(ground);
  AVATAR_LIST.forEach((a, row) => [0, 1, 2, 3].forEach((c) => {
    const av = ART.createAvatar(a.id, { colorIndex: c, hat: 'none', scarf: 'none' });
    av.object.position.set((c - 1.5) * 1.6, 0, (row - 2.5) * -1.7 + 2); av.object.rotation.y = Math.PI - 0.3;
    av.setAnim('idle'); content.add(av.object); updaters.push((dt) => av.update(dt));
  }));
  camera.position.set(0, 9, 8); camera.lookAt(0, 0, 1);
}
function showHats() {
  clearContent(); content.add(ground);
  HAT_LIST.forEach((h, i) => {
    const av = ART.createAvatar(AVATAR_LIST[i % 6].id, { hat: h.id, scarf: SCARF_LIST[i % SCARF_LIST.length].id });
    av.object.position.set((i - 3) * 1.6, 0, 0); av.object.rotation.y = Math.PI - 0.3; av.setAnim('cheer'); content.add(av.object); updaters.push((dt) => av.update(dt));
  });
  camera.position.set(0, 1.8, 7); camera.lookAt(0, 1.0, 0);
}
function showProps() {
  clearContent(); content.add(ground);
  const names = Object.keys(PROP_INFO);
  names.forEach((n, i) => {
    const p = ART.createProp(n, n === 'present' ? { variant: 1 } : {});
    const col = i % 6, row = Math.floor(i / 6);
    p.object.position.set((col - 2.5) * 3.2, 0, row * -3.6 + 2);
    content.add(p.object); if (p.update) updaters.push((dt) => p.update(dt));
  });
  for (let i = 0; i < 6; i++) { const p = ART.createProp('present', { variant: i }); p.object.position.set((i - 2.5) * 1.2, 0, 6); content.add(p.object); updaters.push((dt) => p.update(dt)); }
  const g = ART.createProp('present', { golden: true }); g.object.position.set(7.5, 0, 6); content.add(g.object); updaters.push((dt) => g.update(dt));
  camera.position.set(0, 7, 12); camera.lookAt(0, 0.5, -1);
}
function showTrack(two = false) {
  clearContent();
  const centers = two ? [-4.4, 4.4] : [0];
  for (let i = 0; i < 4; i++) { const t = theme.createTile(i, { trackCenters: centers }); t.position.z = -i * theme.tileLength + theme.tileLength; content.add(t); }
  const avs = centers.map((c, k) => {
    const av = ART.createAvatar(AVATAR_LIST[(k * 2) % 6].id, { colorIndex: k, hat: k ? 'antlers' : 'santa', scarf: k ? 'rainbow' : 'candy' });
    av.object.position.set(c + (k ? 0 : LANE_W), 0, -2); av.setAnim('run'); content.add(av.object); updaters.push((dt) => av.update(dt, 1)); return av;
  });
  const spots = [['present', -1, -12, { variant: 1 }], ['present', -1, -15, { variant: 3 }], ['present', 0, -18, { golden: true }], ['reindeer', 1, -22], ['garland', 0, -30], ['log', -1, -38], ['powerCocoa', 1, -14], ['snowdrift', 0, -26], ['candyarch', 1, -36]];
  for (const c of centers) for (const [n, lane, z, o] of spots) {
    const p = ART.createProp(n, o || {}); p.object.position.set(c + lane * LANE_W, 0, z); content.add(p.object); if (p.update) updaters.push((dt) => p.update(dt));
  }
  avs.forEach((a) => a.object.position.y = 0);
  camera.position.set(two ? 0 : 0, 4.2, 5.5); camera.lookAt(0, 1, -12);
  updaters.push((dt) => theme.update(dt, 12, camera));
}
function showSleigh() {
  clearContent(); content.add(ground);
  const s = ART.createSleigh(); s.object.position.y = 1.5; content.add(s.object); updaters.push((dt) => s.update(dt));
  const av = ART.createAvatar('polarbear', { hat: 'santa', scarf: 'red' }); av.object.position.copy(s.seat).add(new THREE.Vector3(0, 1.5, 0)); av.setAnim('cheer'); content.add(av.object); updaters.push((dt) => av.update(dt));
  for (let i = 0; i < 5; i++) { const st = ART.createProp('star'); st.object.position.set(-3 + i * 1.5, 3.5 + Math.sin(i) , -6); content.add(st.object); updaters.push((dt) => st.update(dt)); }
  const bank = ART.createProp('snowbank'); bank.object.position.set(5, 0, 0); content.add(bank.object);
  const crash = ART.createAvatar('yeti', { hat: 'crown' }); crash.object.position.set(5, 0.1, 0); crash.setAnim('crash'); content.add(crash.object); updaters.push((dt) => crash.update(dt));
  camera.position.set(4, 5, 11); camera.lookAt(0, 1.5, -2);
}

const views = { avatars: showAvatars, colors: showColors, hats: showHats, props: showProps, track: () => showTrack(false), track2: () => showTrack(true), sleigh: showSleigh };
function setView(v) { view = v; views[v](); }

// ----- controls -----
function grp(label, ...els) { const d = document.createElement('div'); d.className = 'grp'; if (label) { const l = document.createElement('label'); l.textContent = label; d.append(l); } d.append(...els); ui.append(d); return d; }
function btn(text, fn) { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; return b; }
function sel(opts, val, fn) { const s = document.createElement('select'); for (const [v, t] of opts) s.add(new Option(t, v, false, v === val)); s.onchange = () => fn(s.value); return s; }

grp('View', ...Object.keys(views).map((v) => btn(v, () => setView(v))));
grp('Avatars', sel(['idle', 'run', 'jump', 'duck', 'crash', 'cheer'].map((a) => [a, a]), anim, (v) => { anim = v; if (view === 'avatars') setView('avatars'); }),
  sel([0, 1, 2, 3].map((c) => [c, 'color ' + (c + 1)]), String(colorIndex), (v) => { colorIndex = +v; if (view === 'avatars') setView('avatars'); }),
  sel([['default', 'default hat'], ...HAT_LIST.map((h) => [h.id, h.name])], hat, (v) => { hat = v; if (view === 'avatars') setView('avatars'); }),
  sel(SCARF_LIST.map((h) => [h.id, h.name]), scarf, (v) => { scarf = v; if (view === 'avatars') setView('avatars'); }));

let audio;
const ensureAudio = () => { audio ||= createAudio(); audio.resume(); return audio; };
grp('Music', btn('menu', () => { const a = ensureAudio(); a.music.start('menu'); }), btn('run', () => ensureAudio().music.start('run')), btn('sleigh', () => ensureAudio().music.start('sleigh')), btn('stop', () => ensureAudio().music.stop()),
  btn('mute (M)', () => ensureAudio().toggleMute()));
grp('Sounds', ...SFX_NAMES.map((n) => btn(n, () => ensureAudio().sfx.play(n, { combo: Math.floor(Math.random() * 8), n: 3 }))), btn('bells on', () => ensureAudio().sfx.startBells()), btn('bells off', () => ensureAudio().sfx.stopBells()));
addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') ensureAudio().toggleMute(); });
if (q.get('hideui')) ui.style.display = 'none';

setView(view);
renderer.setAnimationLoop(() => {
  clock.update(); const dt = Math.min(clock.getDelta(), 0.05);
  for (const u of updaters) u(dt);
  if (view === 'avatars' || view === 'hats' || view === 'colors') theme.update(dt, 0, camera);
  renderer.render(scene, camera);
  window.__frames = (window.__frames || 0) + 1; window.__info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
});
