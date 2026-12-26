// Formes simples liées à un os (visage, accessoires souples) et vue des os.
import * as THREE from 'three';

export class Parts {
  constructor(rig) { this.rig = rig; this.idx = Object.fromEntries(rig.skeleton.bones.map((b, i) => [b.name, i])); this.list = []; }
  /**
   * Volume le long d'un axe : `rows` = [position 0-1, demi-largeur, demi-épaisseur, décalage avant].
   * `front` : direction de l'épaisseur. Les bouts sont arrondis.
   */
  tube(bone, a, b, rows, color, front = [0, 0, 1], seg = 20, cap = 0.5) {
    const A = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(A), len = dir.length();
    dir.normalize();
    const v = new THREE.Vector3(...front); v.addScaledVector(dir, -v.dot(dir)).normalize();
    const u = new THREE.Vector3().crossVectors(dir, v);
    const full = [], dome = [0.02, 0.4, 0.7, 0.9], r0 = rows[0], r1 = rows.at(-1);
    for (const k of dome) full.push([r0[0] * len - Math.sqrt(1 - k * k) * cap * Math.min(r0[1], r0[2]), r0[1] * k, r0[2] * k, r0[3] ?? 0]);
    // Courbe lissée (Catmull-Rom) entre les sections données
    for (let i = 0; i < rows.length; i++) {
      full.push([rows[i][0] * len, rows[i][1], rows[i][2], rows[i][3] ?? 0]);
      if (i < rows.length - 1) for (const t of [0.33, 0.67]) {
        const m = (j) => {
          const [p, q, r, s] = [i - 1, i, i + 1, i + 2].map((k) => rows[Math.min(rows.length - 1, Math.max(0, k))][j] ?? 0);
          return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
        };
        full.push([(rows[i][0] + (rows[i + 1][0] - rows[i][0]) * t) * len, m(1), m(2), m(3)]);
      }
    }
    for (const k of [...dome].reverse()) full.push([r1[0] * len + Math.sqrt(1 - k * k) * cap * Math.min(r1[1], r1[2]), r1[1] * k, r1[2] * k, r1[3] ?? 0]);
    const P = [], I = [];
    for (const [d, ru, rv, o] of full) for (let s = 0; s < seg; s++) {
      const w = (s / seg) * Math.PI * 2;
      const p = A.clone().addScaledVector(dir, d).addScaledVector(u, Math.cos(w) * ru).addScaledVector(v, Math.sin(w) * rv + o);
      P.push(p.x, p.y, p.z);
    }
    for (let r = 0; r < full.length - 1; r++) for (let s = 0; s < seg; s++) {
      const q = (s + 1) % seg, a0 = r * seg + s, a1 = r * seg + q, b0 = a0 + seg, b1 = a1 + seg;
      I.push(a0, b0, a1, a1, b0, b1);
    }
    return this.push(bone, P, I, color);
  }
  ball(bone, c, r, color, scale = [1, 1, 1], theta = Math.PI, tilt = 0) {
    const g = new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, theta).rotateX(tilt).scale(...scale).translate(...c);
    return this.push(bone, [...g.attributes.position.array], [...g.index.array], color);
  }
  push(bone, P, I, color) { this.list.push({ bone, P, I, color: new THREE.Color(color) }); return this; }
  /** Peau souple : `f(x, y, z)` renvoie [os, poids, os2, poids2, ...] pour chaque sommet de la dernière pièce. */
  weights(f) { this.list.at(-1).f = f; return this; }
  mesh(material) {
    const pos = [], col = [], si = [], sw = [], idx = [], nor = [];
    for (const { bone, P, I, color, f } of this.list) {
      const g = new THREE.BufferGeometry(), o = pos.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      for (const x of g.attributes.normal.array) nor.push(x);
      for (const x of P) pos.push(x);
      for (const i of I) idx.push(i + o);
      for (let i = 0; i < P.length / 3; i++) { col.push(color.r, color.g, color.b); 
        const w = f ? f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) : [bone, 1];
        for (let k = 0; k < 4; k++) { si.push(w[k * 2] ? this.idx[w[k * 2]] : 0); sw.push(w[k * 2 + 1] ?? 0); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(idx);
    const m = new THREE.SkinnedMesh(g, material);
    m.frustumCulled = false;
    this.rig.root.updateMatrixWorld(true);
    m.bind(this.rig.skeleton, this.rig.root.matrixWorld);
    return m;
  }
}

/** Les os dessinés en losanges, visibles à travers le corps. */
export function createBoneView(rig, colors = { left: '#0aa5a0', right: '#ffcf3f', mid: '#ffffff' }) {
  const g = new Parts(rig);
  for (const n of Object.keys(rig.bones)) {
    if (/Twist|Lid|Corner|Eye|Brow/.test(n)) continue;
    const a = rig.rest[n], b = rig.tips[n], L = a.distanceTo(b), r = Math.min(L * 0.13, 0.022 * rig.scale);
    const c = n.startsWith('left') ? colors.left : n.startsWith('right') ? colors.right : colors.mid;
    const d = b.clone().sub(a), f = Math.abs(d.y) > Math.abs(d.x) ? [0, 0, 1] : [0, 1, 0];
    const dir = d.normalize(), v = new THREE.Vector3(...f).addScaledVector(dir, -dir.dot(new THREE.Vector3(...f))).normalize(), u = new THREE.Vector3().crossVectors(dir, v);
    const w = a.clone().addScaledVector(dir, L * 0.2), P = [];
    const ring = [u, v, u.clone().negate(), v.clone().negate()].map((x) => w.clone().addScaledVector(x, r));
    for (let i = 0; i < 4; i++) for (const p of [a, ring[(i + 1) % 4], ring[i], b, ring[i], ring[(i + 1) % 4]]) P.push(p.x, p.y, p.z);
    g.push(n, P, P.map((_, i) => i).slice(0, P.length / 3), c);
    g.ball(n, a.toArray(), Math.min(r * 0.7, 0.011 * rig.scale), c);
  }
  const mesh = g.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, transparent: true, side: THREE.DoubleSide }));
  mesh.name = 'Os';
  mesh.renderOrder = 10;
  return mesh;
}
