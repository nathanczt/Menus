// Corps d'essai : un mannequin articulé, une pièce par os. À remplacer par tes propres personnages.
import * as THREE from 'three';
import { toeSegments } from './rig.js';

class Parts {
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

const SKIN = '#f3ece4', JOINT = '#28305c', DARK = '#171c3a', LID = '#d8bfae';

/** Le rig doit être en pose de repos (juste après createRig ou rig.reset()). */
export function createMannequin(rig, { skin = SKIN, joint = JOINT } = {}) {
  const S = rig.scale, m = rig.morph, g = new Parts(rig);
  const R = (n) => rig.rest[n].toArray(), E = (n) => rig.tips[n].toArray();
  const off = (p, x, y, z) => [p[0] + x * S, p[1] + y * S, p[2] + z * S];
  const bk = m.bulk, tk = Math.sqrt(bk), be = m.belly, sh = m.shoulders;
  const rows = (list, w = 1, d = w) => list.map(([t, a, b, o = 0]) => [t, a * w * S, b * d * S, o * S]);
  const T = (bone, a, b, list, w, d, color = skin, front, seg, cap) => g.tube(bone, a, b, rows(list, w, d), color, front, seg, cap);

  // Buste
  const hp = R('hips');
  T('hips', off(hp, 0, -0.075, 0), off(hp, 0, 0.075, 0), [[0, 0.085, 0.075], [0.35, 0.145, 0.098, -0.008], [0.8, 0.134, 0.09], [1, 0.127, 0.086]], 0.5 * m.hips + 0.5 * tk * m.hips, (tk + be) / 2);
  const waist = 0.35 * m.hips + 0.35 * tk + 0.3 * be;
  T('spine', off(R('spine'), 0, -0.02, 0), E('spine'), [[0, 0.108, 0.076], [0.5, 0.106, 0.078, 0.004], [1, 0.108, 0.076]], waist, (tk + 2 * be) / 3, joint);
  const top = 0.6 * sh + 0.4 * tk;
  T('chest', off(R('chest'), 0, -0.015, 0), E('chest'), [[0, 0.114, 0.082, 0.004], [0.5, 0.126, 0.092, 0.006], [1, 0.136, 0.097, 0.006]], (top + waist) / 2, (tk + be) / 2);
  T('upperChest', off(R('upperChest'), 0, 0.012, 0), off(E('upperChest'), 0, -0.018, 0), [[0, 0.139, 0.098, 0.006], [0.4, 0.150, 0.098, 0.006], [0.75, 0.128, 0.076], [1, 0.062, 0.052, -0.004]], top, tk);
  T('neck', off(R('neck'), 0, -0.025, 0), off(E('neck'), 0, 0.02, 0.004), [[0, 0.054, 0.052], [0.5, 0.047, 0.048], [1, 0.046, 0.048]], tk, tk, joint);

  // Tête
  const H = m.head, hd = R('head'), h = (x, y, z) => off(hd, x * H, y * H, z * H);
  T('head', h(0, 0.015, 0), h(0, 0.205, 0), [[0, 0.046, 0.055, -0.006], [0.15, 0.062, 0.078, 0], [0.33, 0.074, 0.092, 0.002], [0.5, 0.080, 0.098, 0], [0.62, 0.0795, 0.097, -0.003], [0.73, 0.074, 0.090, -0.005], [0.83, 0.064, 0.078, -0.007], [0.91, 0.050, 0.061, -0.008], [0.96, 0.036, 0.044, -0.009], [0.99, 0.020, 0.024, -0.01]], H, H, skin, undefined, 28, 0.12);
  T('jaw', h(0, -0.018, 0.052), h(0, 0.022, 0.030), [[0, 0.020, 0.022, 0.002], [0.45, 0.036, 0.038, 0.002], [1, 0.046, 0.049, 0]], H, H, skin, undefined, 20, 0.25);
  T('head', h(0, 0.029, 0.034), h(0, 0.052, 0.034), [[0, 0.042, 0.047], [1, 0.050, 0.046]], H, H, skin, undefined, 24, 0.3);
  // Intérieur de la bouche, caché tant que la mâchoire est fermée
  g.ball('head', h(0, 0.014, 0.047), 0.026 * S * H, '#5a1420', [1, 1, 1]);
  for (const l of g.list.slice(-1)) { const c = h(0, 0.014, 0.047); l.P = l.P.map((v, i) => c[i % 3] + (v - c[i % 3]) * [1, 0.6, 1][i % 3]); }
  T('head', h(0, 0.082, 0.092), h(0, 0.048, 0.103), [[0, 0.005, 0.006], [0.8, 0.009, 0.009], [1, 0.008, 0.007]], H, H, skin, undefined, 10);
  // Lèvres : la haute suit la tête, la basse la mâchoire, et les bouts suivent les coins de la bouche.
  for (const [bone, y] of [['head', 0.0265], ['jaw', 0.0215]]) {
    T(bone, h(-0.029, y, 0.083), h(0.029, y, 0.083), [[0, 0.002, 0.002], [0.25, 0.003, 0.0026], [0.5, 0.003, 0.0026], [0.75, 0.003, 0.0026], [1, 0.002, 0.002]], H, H, DARK, undefined, 8);
    const l = g.list.at(-1), k = 0.029 * S * H;
    for (let i = 0; i < l.P.length; i += 3) l.P[i + 2] -= Math.min(1.2, (l.P[i] / k) ** 2) * 0.013 * S * H;
    g.weights((x) => { const w = Math.min(1, (x / k) ** 2); return [x > 0 ? 'leftMouthCorner' : 'rightMouthCorner', w, bone, 1 - w]; });
  }
  for (const s of ['left', 'right']) {
    const k = s === 'left' ? 1 : -1, e = R(s + 'Eye'), u = S * H;
    g.ball(s + 'Eye', e, 0.0195 * u, '#ffffff');
    g.ball(s + 'Eye', [e[0], e[1], e[2] + 0.0115 * u], 0.0092 * u, DARK);
    g.ball(s + 'UpperLid', [0, 0, 0], 0.0222 * u, LID, undefined, Math.PI * 0.42, -0.25);
    g.ball(s + 'LowerLid', [0, 0, 0], 0.0218 * u, LID, undefined, Math.PI * 0.30, Math.PI + 0.1);
    for (const l of g.list.slice(-2)) for (let i = 0; i < l.P.length; i += 3) { l.P[i] += e[0]; l.P[i + 1] += e[1]; l.P[i + 2] += e[2]; }
    T(s + 'Brow', h(k * 0.013, 0.107, 0.099), h(k * 0.056, 0.110, 0.080), [[0, 0.0055, 0.005], [0.5, 0.005, 0.005], [1, 0.002, 0.003]], H, H, DARK, undefined, 8);
    T('head', h(k * 0.080, 0.045, -0.004), h(k * 0.086, 0.088, -0.012), [[0, 0.012, 0.005], [0.7, 0.018, 0.006], [1, 0.012, 0.005]], H, H, skin, [1, 0, 0], 10);

    // Bras. L'axe va vers l'extérieur, l'épaisseur est verticale.
    const F = [0, 1, 0], ua = R(s + 'UpperArm'), la = R(s + 'LowerArm'), w = R(s + 'Hand');
    T(s + 'Shoulder', off(R(s + 'Shoulder'), k * 0.03, 0.008, -0.004), off(ua, -k * 0.03, 0.01, 0), [[0, 0.036, 0.024], [1, 0.042, 0.032]], tk, tk, joint, F);
    g.ball(s + 'UpperArm', ua, 0.050 * S * tk, joint);
    T(s + 'UpperArm', off(ua, k * 0.022, 0, 0), off(la, -k * 0.022, 0, 0), [[0, 0.048, 0.054, 0.004], [0.3, 0.047, 0.051], [0.6, 0.043, 0.045], [1, 0.033, 0.034]], bk, bk, skin, F);
    g.ball(s + 'LowerArm', la, 0.034 * S * tk, joint);
    const mid = la.map((v, i) => v + (w[i] - v) * 0.45);
    T(s + 'LowerArmTwist', off(la, k * 0.02, 0, 0), mid, [[0, 0.034, 0.033], [0.5, 0.042, 0.038], [1, 0.038, 0.034]], bk, bk, skin, F);
    T(s + 'LowerArm', mid, off(w, -k * 0.012, 0, 0), [[0, 0.037, 0.033], [0.6, 0.029, 0.025], [1, 0.026, 0.021]], (bk + tk) / 2, (bk + tk) / 2, skin, F);

    // Main
    const hs = m.hands, th = 0.7 + 0.3 * tk, hf = (x, y, z) => off(w, k * x * hs, y * hs, z * hs);
    g.ball(s + 'Hand', w, 0.022 * S * hs * th, joint, undefined);
    T(s + 'Hand', hf(0.014, 0, 0), hf(0.082, 0, 0), [[0, 0.024, 0.013], [0.5, 0.036, 0.0135], [1, 0.038, 0.0115]], hs, hs * th, skin, F, 16, 0.6);
    for (const [n, r] of [['Index', 0.0086], ['Middle', 0.0090], ['Ring', 0.0086], ['Little', 0.0074]])
      ['Proximal', 'Intermediate', 'Distal'].forEach((p, i) => {
        const a = R(s + n + p), b = E(s + n + p), q = r * (1 - i * 0.07), t = (x) => a.map((v, j) => v + (b[j] - v) * x);
        g.ball(s + n + p, a, q * 0.98 * S * hs * th, joint);
        T(s + n + p, t(0.16), t(i === 2 ? 0.82 : 0.88), [[0, q, q], [1, q * 0.93, q * 0.93]], hs * th, hs * th, skin, F, 10, 0.9);
      });
    ['Metacarpal', 'Proximal', 'Distal'].forEach((p, i) => {
      const a = R(s + 'Thumb' + p), b = E(s + 'Thumb' + p), q = [0.0135, 0.0105, 0.0098][i], t = (x) => a.map((v, j) => v + (b[j] - v) * x);
      g.ball(s + 'Thumb' + p, a, q * S * hs * th, joint);
      T(s + 'Thumb' + p, t(0.14), t(i === 2 ? 0.8 : 0.88), [[0, q, q], [1, q * 0.9, q * 0.88]], hs * th, hs * th, skin, F, 10, 0.9);
    });

    // Jambes
    const ul = R(s + 'UpperLeg'), ll = R(s + 'LowerLeg'), ft = R(s + 'Foot'), to = R(s + 'Toes'), fs = m.feet;
    g.ball(s + 'UpperLeg', ul, 0.070 * S * tk, joint);
    T(s + 'UpperLeg', off(ul, 0, -0.03, 0), off(ll, 0, 0.032, 0), [[0, 0.074, 0.080, -0.002], [0.3, 0.071, 0.077, 0.004], [0.7, 0.056, 0.060, 0.004], [1, 0.046, 0.049]], bk);
    g.ball(s + 'LowerLeg', ll, 0.046 * S * tk, joint);
    T(s + 'LowerLeg', off(ll, 0, -0.03, 0), off(ft, 0, 0.02, 0), [[0, 0.044, 0.046, -0.002], [0.28, 0.050, 0.055, -0.012], [0.65, 0.037, 0.040, -0.006], [1, 0.030, 0.033]], bk);
    g.ball(s + 'Foot', ft, 0.033 * S * tk, joint);
    const heel = [ft[0], 0.036 * S * fs, ft[2] - 0.028 * S * fs];
    T(s + 'Foot', heel, [to[0], to[1] + 0.004 * S, to[2] - 0.012 * S * fs], [[0, 0.029, 0.032, 0.002], [0.3, 0.032, 0.036, 0.006], [0.7, 0.037, 0.027, 0.003], [1, 0.041, 0.021]], fs, fs, skin, F);
    g.ball(s + 'Toes', to, 0.0195 * S * fs, joint, [1, 1, 1]);
    T(s + 'Toes', [to[0], to[1] - 0.003 * S, to[2] + 0.004 * S * fs], [to[0], to[1] - 0.008 * S * fs, to[2] + 0.014 * S * fs], [[0, 0.041, 0.018], [1, 0.040, 0.0125]], fs, fs, skin, F);
    for (const [t, r] of [['Toe1', 0.0122], ['Toe2', 0.0080], ['Toe3', 0.0076], ['Toe4', 0.0072], ['Toe5', 0.0070]])
      toeSegments(t).forEach((p, i, all) => {
        const a = R(s + t + p), b = E(s + t + p), q = r * (1 - i * 0.05), at = (x) => a.map((v, j) => v + (b[j] - v) * x);
        g.ball(s + t + p, a, q * 0.96 * S * fs, joint);
        T(s + t + p, at(0.18), at(i === all.length - 1 ? 0.75 : 0.86), [[0, q, q * 0.95], [1, q * 0.95, q * 0.88]], fs, fs, skin, F, 10, 0.9);
      });
  }
  const mesh = g.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
  mesh.name = 'Mannequin';
  mesh.castShadow = true;
  return mesh;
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
