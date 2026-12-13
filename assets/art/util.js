// Shared helpers for all hand-built art. No images, no downloads: every model is a
// list of primitive shapes merged into one or two meshes (cheap on integrated GPUs).
//
// A shape is: [kind, color, pos?, scale?, rot?, flags?]
//   kind   'sphere' | 'box' | 'cyl' | 'cone' | 'torus' | 'hemi'  (all unit size, centred)
//   color  0xRRGGBB
//   pos    [x,y,z]   scale [sx,sy,sz] or a number   rot [rx,ry,rz] radians
//   flags  'glow' = unlit (windows, lamps, sparkles)
import * as THREE from 'three';

const raw = {
  sphere: new THREE.SphereGeometry(1, 10, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
  torus: new THREE.TorusGeometry(1, 0.28, 5, 12),
  hemi: new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2),
};
const G = {};
for (const k in raw) G[k] = raw[k].toNonIndexed();

export const litMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

/** Collects shapes (with optional world transforms) and merges them into one lit + one glow mesh. */
export class Collector {
  constructor() { this.lit = { p: [], n: [], c: [] }; this.glow = { p: [], n: [], c: [] }; }

  /** @param shapes list of shapes  @param world optional THREE.Matrix4 applied on top of each shape */
  add(shapes, world) {
    for (const sh of shapes) {
      if (!sh) continue;
      const [kind, color, pos = [0, 0, 0], scale = 1, rot = [0, 0, 0], flag] = sh;
      const sc = typeof scale === 'number' ? [scale, scale, scale] : scale;
      _p.set(pos[0], pos[1], pos[2]);
      _s.set(sc[0], sc[1], sc[2]);
      _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
      _m.compose(_p, _q, _s);
      if (world) _m.premultiply(world);
      _c.set(color);
      const dst = flag === 'glow' ? this.glow : this.lit;
      const pa = G[kind].attributes.position.array;
      for (let i = 0; i < pa.length; i += 9) {
        _a.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(_m);
        _b.set(pa[i + 3], pa[i + 4], pa[i + 5]).applyMatrix4(_m);
        _d.set(pa[i + 6], pa[i + 7], pa[i + 8]).applyMatrix4(_m);
        const nx = (_b.y - _a.y) * (_d.z - _a.z) - (_b.z - _a.z) * (_d.y - _a.y);
        const ny = (_b.z - _a.z) * (_d.x - _a.x) - (_b.x - _a.x) * (_d.z - _a.z);
        const nz = (_b.x - _a.x) * (_d.y - _a.y) - (_b.y - _a.y) * (_d.x - _a.x);
        const l = Math.hypot(nx, ny, nz) || 1;
        for (const v of [_a, _b, _d]) {
          dst.p.push(v.x, v.y, v.z);
          dst.n.push(nx / l, ny / l, nz / l);
          dst.c.push(_c.r, _c.g, _c.b);
        }
      }
    }
    return this;
  }

  toGroup() {
    const group = new THREE.Group();
    for (const [name, mat] of [['lit', litMaterial], ['glow', glowMaterial]]) {
      const d = this[name];
      if (!d.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = name;
      group.add(mesh);
    }
    return group;
  }
}

/** Merge shapes into a Group holding at most two meshes (lit + glow). */
export function build(shapes) {
  return new Collector().add(shapes).toGroup();
}

/** Remove every child of a group, freeing merged geometries. */
export function clear(group) {
  for (const ch of [...group.children]) {
    group.remove(ch);
    ch.traverse?.((o) => o.geometry?.dispose());
  }
}

let _blob;
/** Cheap blob shadow: one soft dark disc, no shadow maps. */
export function blobShadow(radius = 0.6) {
  if (!_blob) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const x = cv.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(20,30,70,0.55)');
    g.addColorStop(1, 'rgba(20,30,70,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    _blob = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: _blob, transparent: true, depthWrite: false }),
  );
  m.position.y = 0.02;
  m.name = 'shadow';
  return m;
}

/** Tiny seeded random so a tile looks the same every time it is rebuilt. */
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export { THREE };
