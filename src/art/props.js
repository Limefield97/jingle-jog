// PLACEHOLDER props built from primitives. Swap the bodies of these functions for real models.
// Contract: createProp(type) returns a THREE.Object3D whose origin is at ground level, centered
// in its lane, facing the camera (+z). Types: present, golden, gift (Team Gift), angel (Snow Angel), reindeer, log, garland, tree.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };

const M = {
  red: mat(0xd6322e), green: mat(0x1f8a4c), gold: mat(0xffc93c, { emissive: 0x553d00 }), brown: mat(0x7a4a24),
  white: mat(0xffffff), ribbon: mat(0xffe27a), dark: mat(0x3b2a1a), snowGreen: mat(0x2f9e5f),
};

export function createProp(type) {
  const g = new THREE.Group();
  switch (type) {
    case 'present': case 'golden': {
      const gold = type === 'golden', s = gold ? 0.7 : 0.5;
      g.add(mesh(new THREE.BoxGeometry(s, s, s), gold ? M.gold : M.red, 0, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(s * 1.05, s * 0.18, s * 1.05), M.ribbon, 0, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(s * 0.18, s * 1.05, s * 1.05), M.ribbon, 0, 0, 0));
      g.userData.spin = true; g.userData.lift = s / 2;
      break;
    }
    case 'reindeer': {
      g.add(mesh(new THREE.BoxGeometry(1.0, 0.9, 1.3), M.brown, 0, 1.0, 0));
      g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), M.brown, 0, 1.8, 0.65));
      g.add(mesh(new THREE.SphereGeometry(0.12, 8, 8), M.red, 0, 1.75, 0.95));
      for (const x of [-0.35, 0.35]) for (const z of [-0.45, 0.45]) g.add(mesh(new THREE.BoxGeometry(0.2, 0.6, 0.2), M.dark, x, 0.3, z));
      for (const x of [-0.2, 0.2]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.6, 5), M.dark, x, 2.3, 0.6));
      break;
    }
    case 'log': {
      const l = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.9, 10), M.brown, 0, 0.4, 0);
      l.rotation.z = Math.PI / 2; g.add(l);
      g.add(mesh(new THREE.BoxGeometry(2.0, 0.15, 0.7), M.white, 0, 0.72, 0));
      break;
    }
    case 'garland': {
      g.add(mesh(new THREE.BoxGeometry(2.0, 0.35, 0.35), M.snowGreen, 0, 1.35, 0));
      for (const x of [-0.6, 0, 0.6]) g.add(mesh(new THREE.SphereGeometry(0.12, 8, 8), x === 0 ? M.red : M.gold, x, 1.1, 0.1));
      for (const x of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.15, 1.7, 0.15), M.dark, x, 0.85, 0));
      break;
    }
    case 'gift': {
      g.add(mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), mat(0x9b4dff, { emissive: 0x2a0a55 }), 0, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(1.06, 0.2, 1.06), M.ribbon, 0, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(0.2, 1.06, 1.06), M.ribbon, 0, 0, 0));
      g.add(mesh(new THREE.SphereGeometry(0.22, 8, 8), M.ribbon, 0, 0.62, 0));
      g.userData.spin = true; g.userData.height = 1.1;
      break;
    }
    case 'angel': {
      const glow = mat(0xffffff, { emissive: 0x9ad8ff });
      g.add(mesh(new THREE.SphereGeometry(0.35, 12, 10), glow, 0, 0, 0));
      const ring = mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 16), M.gold, 0, 0.5, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
      for (const sx of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.7, 0.08, 0.4), glow, sx * 0.55, 0.05, 0); w.rotation.z = sx * 0.4; g.add(w); }
      g.userData.spin = true; g.userData.height = 1.3;
      break;
    }
    case 'tree': {
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.8, 6), M.brown, 0, 0.4, 0));
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(1.4 - i * 0.35, 1.6, 7), M.green, 0, 1.4 + i * 0.9, 0));
      g.add(mesh(new THREE.ConeGeometry(0.5, 0.5, 7), M.white, 0, 3.8, 0));
      break;
    }
    default: g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), M.white));
  }
  return g;
}
