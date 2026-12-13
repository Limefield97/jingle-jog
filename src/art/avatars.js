// PLACEHOLDER avatar built from boxes. Swap for the six real characters.
// Contract: createAvatar(id, {color}) returns { object, update(state, dt) }.
// `object` has its origin at the feet. `state` = { speed, y, ducking, crashed, crashT, cheer, stumble }.
// The world moves `object` for lane and jump height; update() only animates the body.
import * as THREE from 'three';

export const AVATAR_IDS = ['elf', 'snowman', 'penguin', 'gingerbread', 'polar-bear', 'yeti'];

export function createAvatar(id = 'elf', { color = 0x3a8dde } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const m = (c) => new THREE.MeshLambertMaterial({ color: c });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.55), m(color)); torso.position.y = 1.0; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), m(0xffd9b0)); head.position.y = 1.75; body.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 8), m(0xd6322e)); hat.position.y = 2.15; body.add(hat);
  const legs = [-0.2, 0.2].map((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.3), m(0x2b3a67)); l.position.set(x, 0.3, 0); body.add(l); return l; });
  const arms = [-0.55, 0.55].map((x) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), m(color)); a.position.set(x, 1.0, 0); body.add(a); return a; });
  let phase = 0;

  return {
    id, object: root,
    update(s, dt) {
      if (s.crashed) {
        const u = Math.min(s.crashT / 0.5, 1);
        body.rotation.x = -1.4 * u; body.position.y = -0.55 * u; body.scale.set(1, 1, 1);
        legs.forEach((l) => { l.rotation.x = 0; });
        return;
      }
      phase += dt * (6 + s.speed * 0.9);
      const air = s.y > 0.05;
      body.rotation.set(0, 0, s.stumble ? Math.sin(phase * 3) * 0.25 : 0);
      body.scale.set(1, s.ducking ? 0.55 : 1, 1);
      body.position.y = air ? 0 : Math.abs(Math.sin(phase)) * 0.08;
      legs[0].rotation.x = air ? 0.6 : Math.sin(phase) * 0.9; legs[1].rotation.x = air ? -0.3 : -Math.sin(phase) * 0.9;
      arms[0].rotation.x = s.cheer || air ? Math.PI : -Math.sin(phase) * 0.8; arms[1].rotation.x = s.cheer || air ? Math.PI : Math.sin(phase) * 0.8;
    },
  };
}
