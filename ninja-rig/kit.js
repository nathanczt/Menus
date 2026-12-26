// Tenue d'exemple : montre comment habiller le squelette via les points d'attache.
import * as THREE from 'three';

const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide, ...o });
const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; return o; };

/** Ruban souple (bandeau, écharpe, mèche, pan de manteau) simulé par points reliés. */
export class Ribbon {
  constructor(anchor, { length = 0.4, width = 0.035, n = 8, color = '#c8321f', side = [1, 0, 0], ground = 0.01 } = {}) {
    Object.assign(this, { anchor, n, width, step: length / (n - 1), side: new THREE.Vector3(...side), ground });
    this.p = Array.from({ length: n }, () => new THREE.Vector3()); this.o = this.p.map((v) => v.clone());
    const g = new THREE.BufferGeometry(), I = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(I);
    this.mesh = new THREE.Mesh(g, mat(color)); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.ready = false;
  }
  update(dt, wind = new THREE.Vector3()) {
    const { p, o, n, step } = this, a = this.anchor.getWorldPosition(new THREE.Vector3());
    if (!this.ready || a.distanceTo(p[0]) > 1) { p.forEach((v, i) => { v.copy(a); v.y -= i * step; o[i].copy(v); }); this.ready = true; }
    dt = Math.min(dt, 1 / 30);
    p[0].copy(a);
    for (let i = 1; i < n; i++) {
      const v = p[i].clone().sub(o[i]).multiplyScalar(0.95); o[i].copy(p[i]);
      p[i].add(v).addScaledVector(wind, dt * dt); p[i].y -= 9 * dt * dt;
      if (p[i].y < this.ground) p[i].y = this.ground;
    }
    for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) {
      const d = p[i].clone().sub(p[i - 1]), L = d.length() || 1e-6; d.multiplyScalar((L - step) / L);
      if (i === 1) p[i].sub(d); else { p[i].addScaledVector(d, -0.5); p[i - 1].addScaledVector(d, 0.5); }
    }
    const s = this.side.clone().applyQuaternion(this.anchor.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(this.width / 2);
    const A = this.mesh.geometry.attributes.position;
    p.forEach((v, i) => { A.setXYZ(i * 2, v.x + s.x, v.y + s.y, v.z + s.z); A.setXYZ(i * 2 + 1, v.x - s.x, v.y - s.y, v.z - s.z); });
    A.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}

export function createKunai(s = 1) {
  const g = new THREE.Group(), iron = mat('#4a5063', { metalness: 0.7, roughness: 0.35 });
  const blade = mesh(new THREE.ConeGeometry(0.017, 0.12, 4), iron, [0, 0, 0.115], [Math.PI / 2, 0, 0]); blade.scale.x = 0.45;
  g.add(blade, mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), mat('#c8321f'), [0, 0, 0.01], [Math.PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.014, 0.0035, 8, 18), iron, [0, 0, -0.048], [0, Math.PI / 2, 0]));
  g.scale.setScalar(s); g.name = 'Kunai';
  return g;
}

/** Habille le rig. Renvoie { objects, ribbons } ; appelle ribbon.update(dt) à chaque image. */
export function dress(rig, { cloth = '#c8321f', dark = '#28305c' } = {}) {
  const S = rig.scale, m = rig.morph, tk = Math.sqrt(m.bulk), objects = [], ribbons = [];
  const put = (socket, o) => { rig.attach(socket, o); objects.push(o); return o; };
  const head = new THREE.Group(), u = S * m.head;
  const band = mesh(new THREE.CylinderGeometry(1, 1, 0.034 * u, 32, 1, true), mat(cloth)); band.scale.set(0.083 * u, 1, 0.102 * u);
  const plate = mesh(new THREE.CylinderGeometry(1, 1, 0.029 * u, 16, 1, true, -0.62, 1.24), mat('#c3cad6', { metalness: 0.25, roughness: 0.4 })); plate.scale.set(0.086 * u, 1, 0.106 * u);
  const knot = mesh(new THREE.SphereGeometry(0.014 * u, 12, 8), mat(cloth), [0, 0, -0.106 * u]);
  head.add(band, plate, knot); put('socketForehead', head);
  for (const x of [-1, 1]) {
    const a = new THREE.Object3D(); a.position.set(x * 0.012 * u, 0, -0.112 * u); head.add(a);
    ribbons.push(new Ribbon(a, { length: (0.32 + x * 0.04) * S, width: 0.03 * u, color: cloth }));
  }
  // Ceinture, sacoche, étui, sabre dans le dos
  const w = 0.5 * m.hips * (1 + tk), d = (tk + m.belly) / 2;
  const belt = mesh(new THREE.CylinderGeometry(1, 1.04, 0.045 * S, 32, 1, true), mat(cloth)); belt.scale.set(0.137 * w * S, 1, 0.094 * d * S); put('socketBelt', belt);
  const pouch = mesh(new THREE.BoxGeometry(0.12 * S, 0.075 * S, 0.045 * S), mat(dark), [0.03 * S, 0, 0]); put('socketLowerBack', pouch);
  const hol = new THREE.Group(); hol.add(mesh(new THREE.BoxGeometry(0.022 * S, 0.11 * S, 0.075 * S), mat(dark)));
  const strap = mesh(new THREE.CylinderGeometry(0.074 * S * m.bulk, 0.071 * S * m.bulk, 0.028 * S, 24, 1, true), mat(cloth), [-0.085 * S * m.bulk, 0, 0.003 * S]); strap.scale.z = 1.07;
  hol.add(strap); put('rightSocketThigh', hol).children[1].position.x *= -1;
  const sword = new THREE.Group();
  sword.add(mesh(new THREE.CapsuleGeometry(0.014 * S, 0.62 * S, 4, 12), mat(dark), [0, -0.08 * S, 0]),
    mesh(new THREE.CylinderGeometry(0.03 * S, 0.03 * S, 0.008 * S, 20), mat('#c3cad6', { metalness: 0.25, roughness: 0.4 }), [0, 0.245 * S, 0]),
    mesh(new THREE.CylinderGeometry(0.012 * S, 0.012 * S, 0.2 * S, 12), mat(cloth), [0, 0.35 * S, 0]));
  sword.rotation.z = 0.65; put('socketBack', sword);
  // Protège-bras et jambières
  for (const s of ['left', 'right']) {
    const g = mesh(new THREE.CylinderGeometry(0.031 * S * m.bulk, 0.044 * S * m.bulk, 0.12 * S * m.arms, 20, 1, true), mat(dark), [(s === 'left' ? 1 : -1) * 0.04 * S * m.arms, 0, 0], [0, 0, s === 'left' ? -Math.PI / 2 : Math.PI / 2]);
    put(s + 'SocketForearm', g);
    const sh = mesh(new THREE.CylinderGeometry(0.056 * S * m.bulk, 0.042 * S * m.bulk, 0.17 * S * m.legs, 20, 1, true), mat(dark), [0, -0.02 * S, (-0.057 * m.bulk) * S]); sh.scale.z = 1.08;
    put(s + 'SocketShin', sh);
  }
  return { objects, ribbons, remove() { for (const o of objects) o.removeFromParent(); for (const r of ribbons) r.mesh.removeFromParent(); } };
}
