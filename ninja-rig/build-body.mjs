// Sculpte le corps et la tenue, calcule leurs liens aux os, et écrit body-data.js.
// Le corps est un volume mathématique (distance signée) maillé en une seule peau ; chaque vêtement est
// ce même volume, gonflé puis découpé. Les poids dépendent seulement de la position : peau et tissu plient ensemble.
//   node build-body.mjs
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createRig, FINGERS, TOES, toeSegments } from './rig.js';
import { GARMENTS } from './body.js';

const rig = createRig(), S = rig.scale, H = rig.morph.head, HS = rig.morph.hands;
// Tout est décrit en mètres de référence (avant mise à la taille).
const R = Object.fromEntries(Object.entries(rig.rest).map(([k, v]) => [k, v.toArray().map((x) => x / S)]));
const TIP = Object.fromEntries(Object.entries(rig.tips).map(([k, v]) => [k, v.toArray().map((x) => x / S)]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// ---- Volumes ----
const ellD = (x, y, z, a, b, c) => {
  const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
const ell = (c, r) => (x, y, z) => ellD(x - c[0], y - c[1], z - c[2], ...r);
/** Tube à section ovale. rows = [position 0-1, demi-largeur, demi-épaisseur, décalage]. */
function tube(a, b, rows, front = [0, 0, 1], cap = 1) {
  const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d); d.forEach((_, i) => { d[i] /= L; });
  const f = front.map((v, i) => v - d[i] * (front[0] * d[0] + front[1] * d[1] + front[2] * d[2])), fl = Math.hypot(...f); f.forEach((_, i) => { f[i] /= fl; });
  const u = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]];
  const N = 64, tab = [1, 2, 3].map((j) => Float64Array.from({ length: N + 1 }, (_, i) => { // sections lissées, tabulées
    const t = i / N; let k = 0; while (k < rows.length - 2 && t > rows[k + 1][0]) k++;
    const g = (n) => rows[clamp(n, 0, rows.length - 1)], T = (n) => g(n)[0], V = (n) => g(n)[j] ?? 0;
    const h = T(k + 1) - T(k) || 1, s = clamp((t - T(k)) / h, 0, 1), sl = (n) => (T(n + 1) === T(n - 1) ? 0 : (V(n + 1) - V(n - 1)) / (T(n + 1) - T(n - 1)) * h);
    const s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * V(k) + (s3 - 2 * s2 + s) * sl(k) + (3 * s2 - 2 * s3) * V(k + 1) + (s3 - s2) * sl(k + 1);
  }));
  return (x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2];
    const w = x * d[0] + y * d[1] + z * d[2], t = clamp(w / L, 0, 1) * N, i = Math.min(N - 1, t | 0), m = t - i;
    const g = (T) => T[i] + (T[i + 1] - T[i]) * m, ru = g(tab[0]), rv = g(tab[1]), o = g(tab[2]);
    const over = w < 0 ? -w : w > L ? w - L : 0;
    return ellD(x * u[0] + y * u[1] + z * u[2], x * f[0] + y * f[1] + z * f[2] - o, over, ru, rv, cap * Math.min(ru, rv));
  };
}
const UP = [0, 1, 0];
const vert = (rows) => { const a = rows[0][0], b = rows.at(-1)[0]; return tube([0, a, 0], [0, b, 0], rows.map(([y, ...r]) => [(y - a) / (b - a), ...r]), undefined, 0.6); };
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const A = R.leftUpperArm, E = R.leftLowerArm, W = R.leftHand, HP = R.leftUpperLeg, K = R.leftLowerLeg, F = R.leftFoot, T0 = R.leftToes, HD = R.head;
const torso = vert([[0.875, 0.120, 0.085, -0.008], [0.93, 0.158, 0.104, -0.010], [0.99, 0.150, 0.098, -0.004], [1.06, 0.131, 0.087, 0.002], [1.12, 0.125, 0.083, 0.003],
  [1.19, 0.133, 0.091, 0.003], [1.26, 0.147, 0.100, 0.002], [1.33, 0.153, 0.100, -0.002], [1.385, 0.138, 0.088, -0.008], [1.43, 0.096, 0.066, -0.012], [1.46, 0.062, 0.054, -0.012]]);
const neck = tube([0, 1.42, -0.014], [0, 1.575, 0.004], [[0, 0.062, 0.058], [0.4, 0.052, 0.053], [1, 0.050, 0.053]]);
const trap = tube([0.028, 1.492, -0.022], [0.150, 1.440, -0.016], [[0, 0.030, 0.030], [0.5, 0.026, 0.024], [1, 0.026, 0.022]], UP);
const pecE = ell([0.064, 1.338, 0.052], [0.076, 0.052, 0.042]), pec = (x, y, z) => pecE(Math.hypot(x, 0.022), y, z), glute = ell([0.070, 0.915, -0.052], [0.076, 0.076, 0.062]), lat = ell([0.115, 1.30, -0.030], [0.044, 0.095, 0.052]);
const uarm = tube([A[0] - 0.030, A[1] - 0.004, A[2]], E, [[0, 0.046, 0.046], [0.16, 0.052, 0.054, 0.002], [0.36, 0.047, 0.050], [0.6, 0.043, 0.045], [0.85, 0.036, 0.037], [1, 0.034, 0.034]], UP);
const farm = tube(E, W, [[0, 0.034, 0.034], [0.22, 0.040, 0.037], [0.5, 0.036, 0.032], [0.8, 0.028, 0.023], [1, 0.027, 0.020]], UP);
const thigh = tube([HP[0], HP[1] - 0.01, 0], K, [[0, 0.078, 0.086, -0.004], [0.25, 0.079, 0.086, 0.002], [0.55, 0.068, 0.074, 0.005], [0.85, 0.053, 0.056, 0.003], [1, 0.048, 0.050, 0.001]]);
const shin = tube(K, F, [[0, 0.047, 0.049, 0.001], [0.12, 0.045, 0.047, -0.004], [0.32, 0.051, 0.055, -0.013], [0.6, 0.041, 0.045, -0.009], [0.85, 0.032, 0.036, -0.003], [1, 0.032, 0.036]]);
const knee = ell([K[0], K[1] + 0.006, 0.030], [0.032, 0.040, 0.024]);
const foot = tube([F[0], 0.036, -0.024], [T0[0], 0.0235, T0[2] + 0.004], [[0, 0.030, 0.033], [0.3, 0.033, 0.037, 0.003], [0.65, 0.039, 0.028, 0.001], [1, 0.0425, 0.0185, -0.002]], UP);
const instep = tube([F[0], F[1] + 0.004, 0.004], [F[0] - 0.006, 0.036, 0.085], [[0, 0.030, 0.030], [0.5, 0.028, 0.022], [1, 0.026, 0.012]], UP);
const pad = tube([T0[0], 0.0185, T0[2]], [T0[0], 0.0145, T0[2] + 0.014], [[0, 0.0425, 0.0165], [1, 0.0415, 0.0125]], UP, 0.8);
const hp = (x, y, z) => [W[0] + x * HS, W[1] + y * HS, W[2] + z * HS];
const palm = tube(hp(0.004, 0, 0), hp(0.086, 0, 0), [[0, 0.025, 0.0175], [0.3, 0.033, 0.0165], [0.7, 0.0405, 0.0145], [1, 0.0405, 0.0120]].map((r) => [r[0], r[1] * HS, r[2] * HS]), UP, 0.9);
const thenar = ell(hp(0.034, -0.007, 0.024), [0.027 * HS, 0.013 * HS, 0.016 * HS]);
const digit = (names, r, k = 1) => {
  const P = [...names.map((n) => R[n]), TIP[names.at(-1)]], n = names.length;
  return names.map((_, i) => { const a = r * (1 - i * 0.07) * k, b = r * (1 - (i + 1) * 0.07) * k, end = i === n - 1 ? lerp(P[i], P[i + 1], 1 - (0.85 * b) / Math.hypot(...P[i + 1].map((v, j) => v - P[i][j]))) : P[i + 1];
    return tube(P[i], end, [[0, a, a], [0.5, (a + b) * 0.485, (a + b) * 0.485], [1, b, b * 0.92]], UP, 0.95); });
};
const chainD = (list, k) => (x, y, z) => { let d = list[0](x, y, z); for (let i = 1; i < list.length; i++) d = smin(d, list[i](x, y, z), k); return d; };
const FN = Object.keys(FINGERS), fingersD = FN.map((n) => chainD(digit(['Proximal', 'Intermediate', 'Distal'].map((s) => `left${n}${s}`), { Index: 0.0088, Middle: 0.0091, Ring: 0.0087, Little: 0.0076 }[n], HS), 0.004));
const thumbD = chainD(digit(['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].map((s) => 'left' + s), 0.0122, HS), 0.005);
const TN = Object.keys(TOES), toesD = TN.map((t, i) => chainD(digit(toeSegments(t).map((s) => `left${t}${s}`), [0.0122, 0.0084, 0.0079, 0.0075, 0.0073][i]), 0.004));

// Tête
const h = (x, y, z) => [HD[0] + x * H, HD[1] + y * H, HD[2] + z * H], hr = (rows) => rows.map(([t, a, b, o = 0]) => [t, a * H, b * H, o * H]);
const skull = tube(h(0, 0.030, 0), h(0, 0.143, 0), hr([[0, 0.052, 0.066, -0.004], [0.2, 0.064, 0.083, 0], [0.45, 0.072, 0.092, 0.001], [0.72, 0.0755, 0.096, -0.003], [1, 0.0735, 0.0925, -0.007]]), undefined, 0.94);
const jawD = tube(h(0, -0.020, 0.052), h(0, 0.040, 0.026), hr([[0, 0.024, 0.024, 0], [0.4, 0.037, 0.040, 0], [1, 0.052, 0.058, 0]]), undefined, 0.85);
const nose = tube(h(0, 0.082, 0.087), h(0, 0.053, 0.0985), hr([[0, 0.0045, 0.006], [0.7, 0.0068, 0.0075], [1, 0.0082, 0.0066]]));
const ear = tube(h(0.0695, 0.047, -0.004), h(0.0785, 0.086, -0.014), hr([[0, 0.010, 0.0045], [0.7, 0.0155, 0.0055], [1, 0.011, 0.0045]]), [1, 0, 0.25]);
const socket = ell(R.leftEye, [0.0212 * H, 0.0212 * H, 0.0212 * H]), brow = ell(h(0.026, 0.104, 0.077), [0.026 * H, 0.009 * H, 0.0105 * H]);
const mouthY = HD[1] + 0.024 * H, lips = ell(h(0, 0.027, 0.060), [0.037 * H, 0.024 * H, 0.024 * H]);
const headD = (x, y, z) => {
  let d = smin(skull(x, y, z), jawD(x, y, z), 0.040);
  d = smin(d, brow(x, y, z), 0.014); d = smin(d, lips(x, y, z), 0.022); d = smin(d, nose(x, y, z), 0.009);
  d = smin(d, ear(x, y, z), 0.005);
  return smax(d, -socket(x, y, z), 0.006);
};
const trunkD = (x, y, z) => {
  let d = smin(torso(x, y, z), neck(x, y, z), 0.035);
  d = smin(d, trap(x, y, z), 0.035); d = smin(d, pec(x, y, z), 0.035); d = smin(d, lat(x, y, z), 0.04);
  return smin(d, glute(x, y, z), 0.04);
};
const armD = (x, y, z) => smin(uarm(x, y, z), farm(x, y, z), 0.016);
const legD = (x, y, z) => smin(smin(thigh(x, y, z), shin(x, y, z), 0.018), knee(x, y, z), 0.022);
const handD = (x, y, z) => {
  let d = smin(palm(x, y, z), thenar(x, y, z), 0.012), f = Infinity;
  for (const g of fingersD) f = Math.min(f, g(x, y, z));
  return smin(smin(d, f, 0.007), thumbD(x, y, z), 0.010);
};
const footD = (x, y, z) => {
  let d = smin(smin(foot(x, y, z), instep(x, y, z), 0.025), pad(x, y, z), 0.008), f = Infinity;
  for (const g of toesD) f = Math.min(f, g(x, y, z));
  return smax(smin(d, f, 0.005), 0.0015 - y, 0.004);
};
function bodyD(x, y, z) {
  x = Math.abs(x);
  let d = trunkD(x, y, z);
  if (x > 0.02) d = smin(d, armD(x, y, z), 0.045);
  if (y < 1.14) d = smin(d, legD(x, y, z), 0.035);
  if (y < 0.2) d = smin(d, footD(x, y, z), 0.02);
  if (x > 0.6) d = smin(d, handD(x, y, z), 0.012);
  if (y > 1.35 && x < 0.2) d = smin(d, headD(x, y, z), 0.022);
  return d;
}

// ---- Poids : on descend l'arbre des os, chaque articulation passe une part à l'enfant ----
const REST = (n) => R[n];
function weights(x, y, z, slit = 0) {
  const w = {}, add = (n, v) => { if (v > 1e-4) w[n] = (w[n] ?? 0) + v; };
  const ax = Math.abs(x);
  const pass = (cur, f) => [cur * (1 - f), cur * f];
  // membres : ce qu'ils prennent est retiré au tronc
  let trunk = 1;
  for (const [side, k] of [['left', 1], ['right', -1]]) {
    const X = x * k, half = ss(-0.012, 0.012, X);
    if (!half) continue;
    // jambe
    const thr = 0.898 + 0.55 * (X - HP[0]) + 0.28 * z, fl = ss(-0.055, 0.055, thr - y) * half * ss(0.30, 0.22, X);
    if (fl > 0) {
      trunk -= fl;
      let [ul, c] = pass(fl, ss(-0.045, 0.045, K[1] - y - 0.15 * z)); add(side + 'UpperLeg', ul);
      let [ll, ft] = pass(c, ss(-0.028, 0.030, F[1] + 0.012 + 0.30 * z - y)); add(side + 'LowerLeg', ll);
      let [fo, to] = pass(ft, ss(-0.014, 0.012, z - T0[2])); add(side + 'Foot', fo);
      if (to > 0) {
        const X5 = TN.map((t) => R[`left${t}Proximal`][0]); let i = 0;
        const cut = TN.slice(1).map((_, j) => { const ra = [0.0122, 0.0084, 0.0079, 0.0075, 0.0073]; return (X5[j] + ra[j] + X5[j + 1] - ra[j + 1]) / 2; });
        while (i < 4 && X > cut[i]) i++;
        // part de l'orteil voisin, juste dans le creux
        const share = [[i, 1]];
        for (const [j, c0] of [[i - 1, cut[i - 1]], [i + 1, cut[i]]]) if (c0 !== undefined && j >= 0 && j < 5) { const s = 0.5 * ss(0.0022, 0, Math.abs(X - c0)); share.push([j, s]); share[0][1] -= s; }
        let toes = to;
        for (const [j, s] of share) {
          const seg = toeSegments(TN[j]); let cur = to * s * ss(-0.007, 0.007, z - R[`left${TN[j]}Proximal`][2] - 0.002); toes -= cur;
          seg.forEach((g, q) => { const nx = seg[q + 1] ? ss(-0.004, 0.004, z - R[`left${TN[j]}${seg[q + 1]}`][2]) : 0; add(`${side}${TN[j]}${g}`, cur * (1 - nx)); cur *= nx; });
        }
        add(side + 'Toes', toes);
      }
    }
    // bras
    if (y > 1.15) {
      const fs = ss(0.035, 0.135, X) * ss(1.27, 1.39, y) * 0.9, fa = ss(-0.055, 0.050, X - A[0] + 0.012 - 0.35 * (A[1] - y));
      const arm = Math.max(fs, fa) * (1 - ss(1.50, 1.53, y)); trunk -= arm;
      let c = arm * fa; add(side + 'Shoulder', arm - c);
      let [ua, la] = pass(c, ss(-0.036, 0.036, X - E[0] - 0.2 * z));
      const tu = clamp(1 - (X - A[0]) / ((E[0] - A[0]) * 0.8), 0, 1); add(side + 'UpperArmTwist', ua * tu); add(side + 'UpperArm', ua * (1 - tu));
      let [lo, ha] = pass(la, ss(-0.018, 0.016, X - W[0]));
      const tl = clamp(1 - (X - E[0]) / ((W[0] - E[0]) * 0.85), 0, 1); add(side + 'LowerArmTwist', lo * tl); add(side + 'LowerArm', lo * (1 - tl));
      if (ha > 0) {
        // pouce : proximité avec son axe
        const P = ['Metacarpal', 'Proximal', 'Distal'].map((s) => R['leftThumb' + s]), Q = [...P, TIP.leftThumbDistal];
        let bd = 1, bt = 0;
        for (let i = 0; i < 3; i++) {
          const a = Q[i], b = Q[i + 1], d = b.map((v, j) => v - a[j]), L2 = d.reduce((s, v) => s + v * v, 0), t = clamp(((X - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L2, 0, 1);
          const e = Math.hypot(X - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t); if (e < bd) { bd = e; bt = i + t; }
        }
        const th = ha * ss(0.027, 0.012, bd) * ss(0.012, 0.030, z - W[2]) * ss(0.05, 0.55, bt);
        const t1 = ss(0.84, 1.16, bt), t2 = ss(1.84, 2.16, bt);
        add(side + 'ThumbMetacarpal', th * (1 - t1)); add(side + 'ThumbProximal', th * t1 * (1 - t2)); add(side + 'ThumbDistal', th * t1 * t2);
        ha -= th;
        const Z = FN.map((n) => R[`left${n}Proximal`][2]); let palmW = ha;
        let i = 0; while (i < 3 && z < (Z[i] + Z[i + 1]) / 2) i++;
        const share = [[i, 1]];
        for (const [j, q] of [[i - 1, i - 1], [i + 1, i]]) if (j >= 0 && j < 4) { const s = 0.5 * ss(0.004, 0, Math.abs(z - (Z[q] + Z[q + 1]) / 2)); share.push([j, s]); share[0][1] -= s; }
        for (const [j, s] of share) {
          const seg = ['Proximal', 'Intermediate', 'Distal'].map((g) => `left${FN[j]}${g}`); let cur = ha * s * ss(-0.010, 0.009, X - R[seg[0]][0]); palmW -= cur;
          seg.forEach((g, q) => { const nx = seg[q + 1] ? ss(-0.0055, 0.0055, X - R[seg[q + 1]][0]) : 0; add(side + g.slice(4), cur * (1 - nx)); cur *= nx; });
        }
        add(side + 'Hand', palmW);
      }
    }
  }
  if (trunk > 1e-4) {
    let cur = trunk, n = 'hips';
    for (const c of ['spine', 'chest', 'upperChest']) { const [a, b] = pass(cur, ss(-0.055, 0.055, y - REST(c)[1])); add(n, a); cur = b; n = c; }
    let [u, nk] = pass(cur, ss(-0.030, 0.030, y - R.neck[1] - 0.10 * z) * ss(0.11, 0.06, ax)); add('upperChest', u);
    let [ne, hd] = pass(nk, ss(-0.024, 0.024, y - (HD[1] - 0.006 - 0.36 * z))); add('neck', ne);
    if (hd > 0) {
      // Mâchoire : coupure nette dans la fente de la bouche, douce sur les joues.
      const mw = 0.026 * H, soft = 0.0004 + 0.016 * ss(mw * 0.85, mw * 1.7, ax), front = ss(0.005, 0.055, z);
      const dy = mouthY - y + (slit < 0 ? 0.001 : slit > 0 ? -0.001 : 0);
      const jw = hd * ss(-soft, soft, dy) * front;
      const c = 0.8 * Math.exp(-(((ax - mw) / 0.011) ** 2 + ((y - mouthY) / 0.012) ** 2)) * front;
      add(x > 0 ? 'leftMouthCorner' : 'rightMouthCorner', (jw + (hd - jw)) * c); add('jaw', jw * (1 - c)); add('head', (hd - jw) * (1 - c));
    }
  }
  const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0);
  return top.map(([n, v]) => [n, v / sum]);
}

// ---- Maillage ----
const axis = (list) => { const o = [list[0][0]]; for (const [a, b, s] of list) { const n = Math.max(1, Math.round((b - a) / s)); for (let i = 1; i <= n; i++) o.push(a + ((b - a) * i) / n); } return Float64Array.from(o); };
/** Surface où sdf = 0 sur une grille à pas variable ; les sommets sont ensuite reposés sur la surface exacte. */
function surface(sdf, X, Y, Z) {
  const nx = X.length, ny = Y.length, nz = Z.length, V = new Float32Array(nx * ny * nz).fill(NaN), id = (i, j, k) => (k * ny + j) * nx + i, B = 8;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const e = [Math.min(nx - 1, i + B), Math.min(ny - 1, j + B), Math.min(nz - 1, k + B)], c = [(X[i] + X[e[0]]) / 2, (Y[j] + Y[e[1]]) / 2, (Z[k] + Z[e[2]]) / 2];
    if (Math.abs(sdf(...c)) > Math.hypot(X[e[0]] - X[i], Y[e[1]] - Y[j], Z[e[2]] - Z[k]) * 1.1 + 0.012) continue;
    for (let kk = k; kk <= e[2]; kk++) for (let jj = j; jj <= e[1]; jj++) for (let ii = i; ii <= e[0]; ii++) { const q = id(ii, jj, kk); if (V[q] !== V[q]) V[q] = sdf(X[ii], Y[jj], Z[kk]); }
  }
  const P = [], I = [], vid = new Map(), cor = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const EDG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = id(i, j, k); let m = 0, bad = false;
    for (let c = 0; c < 8; c++) { const v = V[q + cor[c]]; if (v !== v) { bad = true; break; } if (v < 0) m |= 1 << c; }
    if (bad || m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDG) if (((m >> a) ^ (m >> b)) & 1) {
      const va = V[q + cor[a]], t = va / (va - V[q + cor[b]]), g = (c, ar, bit, o) => ar[o + ((c >> bit) & 1)];
      x += g(a, X, 0, i) + (g(b, X, 0, i) - g(a, X, 0, i)) * t; y += g(a, Y, 1, j) + (g(b, Y, 1, j) - g(a, Y, 1, j)) * t; z += g(a, Z, 2, k) + (g(b, Z, 2, k) - g(a, Z, 2, k)) * t; n++;
    }
    vid.set(q, P.length / 3); P.push(x / n, y / n, z / n);
  }
  const quad = (a, b, c, d, f) => { const v = [a, b, c, d].map((q) => vid.get(q)); if (v.includes(undefined)) return; f ? I.push(v[0], v[2], v[1], v[0], v[3], v[2]) : I.push(v[0], v[1], v[2], v[0], v[2], v[3]); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = id(i, j, k), v = V[q]; if (v !== v) continue;
    const a = V[q + 1], b = V[q + nx], c = V[q + nx * ny], dy = nx, dz = nx * ny;
    if (a === a && (v < 0) !== (a < 0)) quad(q, q - dy, q - dy - dz, q - dz, v >= 0);
    if (b === b && (v < 0) !== (b < 0)) quad(q, q - dz, q - dz - 1, q - 1, v >= 0);
    if (c === c && (v < 0) !== (c < 0)) quad(q, q - 1, q - 1 - dy, q - dy, v >= 0);
  }
  for (let n = 0; n < P.length; n += 3) for (let it = 0; it < 3; it++) {
    const g = grad(sdf, P[n], P[n + 1], P[n + 2]), d = sdf(P[n], P[n + 1], P[n + 2]), s = clamp(d / Math.max(0.3, g[3]), -0.003, 0.003); for (let a = 0; a < 3; a++) P[n + a] -= g[a] * s;
  }
  return { P, I };
}
function grad(f, x, y, z, e = 0.0004) {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l, l / (2 * e)];
}
/** Coupe les triangles le long de f = 0. keep : ne garder que f > 0. where : limite la coupe. */
function cut(M, f, keep = true, where) {
  const { P } = M, val = [], I = [], mid = new Map(), at = (i) => (val[i] ??= (() => { const v = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); return Math.abs(v) < 1e-5 ? 0 : v; })());
  const split = (a, b) => {
    const k = a < b ? a * 1e7 + b : b * 1e7 + a; if (mid.has(k)) return mid.get(k);
    const va = at(a), vb = at(b), t = va / (va - vb), p = [0, 1, 2].map((j) => P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * t);
    const r = where && !where(...p) ? -1 : P.length / 3; if (r >= 0) { P.push(...p); val[r] = 0; } mid.set(k, r); return r;
  };
  for (let t = 0; t < M.I.length; t += 3) {
    const v = [M.I[t], M.I[t + 1], M.I[t + 2]], pol = [];
    for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; pol.push(a); if (at(a) * at(b) < 0) { const m = split(a, b); if (m >= 0) pol.push(m); } }
    const z = pol.filter((q) => at(q) === 0);
    if (pol.length === 3) { if (!keep || Math.max(...pol.map(at)) > 0) I.push(...pol); continue; }
    if (z.length < 2) { const m = pol.findIndex((q) => at(q) === 0); const o = [...pol.slice(m), ...pol.slice(0, m)]; for (let i = 1; i < o.length - 1; i++) if (!keep || at(o[i]) + at(o[i + 1]) > 0) I.push(o[0], o[i], o[i + 1]); continue; }
    const m = pol.indexOf(z[0]), o = [...pol.slice(m), ...pol.slice(0, m)], n = o.indexOf(z[1]);
    for (const part of [o.slice(0, n + 1), [...o.slice(n), o[0]]]) { if (part.length < 3) continue; if (keep && !part.some((q) => at(q) > 0)) continue; for (let i = 1; i < part.length - 1; i++) I.push(part[0], part[i], part[i + 1]); }
  }
  return compact({ P, I, tag: M.tag });
}
function compact(M) {
  const map = new Map(), P = [], I = [], tag = [];
  for (const i of M.I) { if (!map.has(i)) { map.set(i, P.length / 3); P.push(M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]); tag.push(M.tag?.[i] ?? 0); } I.push(map.get(i)); }
  const J = []; for (let t = 0; t < I.length; t += 3) if (I[t] !== I[t + 1] && I[t + 1] !== I[t + 2] && I[t] !== I[t + 2]) J.push(I[t], I[t + 1], I[t + 2]);
  return { P, I: J, tag };
}
/** Allège en gardant de la matière là où la courbure ou les poids changent (coudes, genoux, doigts). */
const hue = Object.fromEntries(Object.keys(rig.bones).map((n, i) => [n, [0.37, 0.71, 0.13].map((k) => ((i + 1) * k * 7.31) % 1)]));
function simplify(M, sdf, tris, line, wk = 0.35) {
  const n = M.P.length / 3, at = new Float32Array(n * 6), lock = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]], g = grad(sdf, ...p); lock[i] = Math.abs(p[0]) < 2e-5 || M.tag[i] || (line && Math.abs(line(...p)) < 2e-5) ? 1 : 0; at.set(g.slice(0, 3), i * 6);
    for (const [b, w] of weights(...p, M.tag[i])) for (let j = 0; j < 3; j++) at[i * 6 + 3 + j] += w * hue[b][j];
  }
  const [I] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(M.I), new Float32Array(M.P), 3, at, 6, [0.25, 0.25, 0.25, wk, wk, wk], lock, tris * 3, 0.02);
  return compact({ P: M.P, I: [...I], tag: M.tag });
}
function mirror(M) {
  const P = [...M.P], tag = [...M.tag], I = [...M.I], map = [];
  for (let i = 0; i < M.P.length / 3; i++) if (Math.abs(M.P[i * 3]) < 2e-5) { P[i * 3] = 0; map[i] = i; } else { map[i] = P.length / 3; P.push(-M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]); tag.push(M.tag[i]); }
  for (let t = 0; t < M.I.length; t += 3) I.push(map[M.I[t]], map[M.I[t + 2]], map[M.I[t + 1]]);
  return { P, I, tag };
}
/** Ourlet : le bord se replie vers l'intérieur pour donner de l'épaisseur au tissu. */
function hem(M, sdf, thick = 0.004, inside = 0.014) {
  const e = new Map(), P = M.P, n0 = M.I.length;
  for (let t = 0; t < n0; t += 3) for (let i = 0; i < 3; i++) { const a = M.I[t + i], b = M.I[t + (i + 1) % 3]; e.set(a * 1e7 + b, [a, b]); }
  const rim = [...e.values()].filter(([a, b]) => !e.has(b * 1e7 + a)), dup = new Map(), tan = new Map();
  for (const [a, b] of rim) { const d = [0, 1, 2].map((j) => P[b * 3 + j] - P[a * 3 + j]); for (const v of [a, b]) { const s = tan.get(v) ?? [0, 0, 0]; tan.set(v, s.map((x, j) => x + d[j])); } }
  const get = (v) => {
    if (dup.has(v)) return dup.get(v);
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], g = grad(sdf, ...p), t = tan.get(v), l = Math.hypot(...t) || 1, u = t.map((x) => x / l);
    const inw = [g[1] * u[2] - g[2] * u[1], g[2] * u[0] - g[0] * u[2], g[0] * u[1] - g[1] * u[0]], q = p.map((x, j) => x - g[j] * thick), r = q.map((x, j) => x + inw[j] * inside - g[j] * 0.001);
    const o = [p, q, q, r].map((c) => { P.push(...c); M.tag.push(0); return P.length / 3 - 1; }); dup.set(v, o); return o;
  };
  for (const [a, b] of rim) { const A = get(a), B = get(b); M.I.push(A[0], A[1], B[1], A[0], B[1], B[0], A[2], A[3], B[3], A[2], B[3], B[2]); }
  return M;
}

// ---- Tenue ----
const wob = (x, y, z, f) => Math.sin(f * (y + 0.5 * z)) * Math.sin(f * 0.37 * (x * 1.3 - z) + 1.7);
const wrapLine = (x, y) => { const a = [0, 1.30], b = [-0.125, 1.00], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return ((x - a[0]) * dy - (y - a[1]) * dx) / -l; }; // > 0 : pan du dessus
const jacketBase = (x, y, z) => { const X = Math.abs(x); let d = trunkD(X, y, z); if (X > 0.02) d = smin(d, armD(X, y, z), 0.06); if (y < 1.14) d = smin(d, legD(X, y, z), 0.05); return d; };
const jacketD = (x, y, z) => {
  const X = Math.abs(x), sl = ss(0.22, 0.60, X);
  let o = 0.017 + 0.010 * sl - 0.013 * ss(0.62, 0.69, X) - 0.006 * ss(1.40, 1.48, y) + 0.004 * ss(0.98, 0.90, y);
  if (z > 0 && y < 1.32 && y > 0.86) o += 0.004 * ss(-0.002, 0.002, wrapLine(x, y));
  o += 0.0022 * Math.sin(150 * X + 40 * z) * ss(0.13, 0.03, Math.abs(X - 0.445)) + 0.0018 * wob(X, y, z, 70) * (1 - ss(0.3, 0.4, X));
  return jacketBase(x, y, z) - o;
};
const neckline = (x, y, z) => Math.min(1.482 - y - 0.25 * Math.max(0, z) + 1.6 * Math.max(0, Math.abs(x) - 0.070), Math.abs(x) - (y - 1.30) * 0.40 + 0.25 * ss(0.025, -0.01, z));
// Galon le long du col et du pan croisé
const trim = (x, y, z) => Math.max(0.020 - neckline(x, y, z), z > 0 && y < 1.33 && y > 1.0 ? 0.020 - Math.abs(wrapLine(x, y) - 0.020) : -1);
const jacketC = (x, y, z) => Math.min(W[0] - 0.012 - Math.abs(x), y - 0.872, neckline(x, y, z));
const pantsBase = (x, y, z) => { const X = Math.abs(x); return smin(trunkD(X, y, z), legD(X, y, z), 0.045); };
const pantsD = (x, y, z) => {
  const X = Math.abs(x), leg = ss(0.88, 0.74, y);
  const puff = 0.016 * leg * ss(0.27, 0.36, y), o = 0.009 + puff + 0.0025 * Math.sin(130 * y + 30 * z) * ss(0.13, 0.03, Math.abs(y - 0.48)) + 0.002 * wob(X, y, z, 60) * leg + 0.002 * Math.sin(170 * y) * ss(0.42, 0.33, y);
  return pantsBase(x, y, z) - o;
};
const pantsC = (x, y) => Math.min(1.035 - y, y - 0.285);
const wrapsD = (x, y, z) => legD(Math.abs(x), y, z) - 0.0065 - 0.0022 * Math.abs(Math.sin(95 * (y + 0.12 * z)));
const wrapsC = (x, y) => Math.min(0.325 - y, y - 0.108);
const guardD = (x, y, z) => { const X = Math.abs(x); return armD(X, y, z) - 0.0275 + 0.010 * ss(0.60, 0.67, X) - 0.0016 * ss(0.2, 0.7, Math.sin(210 * X)); };
const guardC = (x) => Math.min(Math.abs(x) - 0.525, 0.662 - Math.abs(x));
const beltD = (x, y, z) => jacketBase(x, y, z) - 0.029 - 0.0012 * Math.sin(260 * y);
const beltC = (x, y) => Math.min(1.052 - y, y - 0.992);
const solid = (x, z) => { // empreinte de la semelle
  const c = [[F[0], -0.024, 0.038], [F[0] - 0.001, 0.118, 0.050], [F[0] - 0.007, 0.164, 0.042]]; let d = 1;
  for (let i = 0; i < 2; i++) { const [ax, az, ar] = c[i], [bx, bz, br] = c[i + 1], t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) - ar - (br - ar) * t); }
  return d;
};
const shoeBase = (x, y, z) => { const X = Math.abs(x); return smin(smin(foot(X, y, z), instep(X, y, z), 0.025), shin(X, y, z), 0.02); };
const shoeD = (x, y, z) => smax(shoeBase(x, y, z) - 0.0065 - 0.0018 * ss(0.012, 0.004, Math.abs(z - 0.075)), 0.001 - y, 0.003);
const shoeC = (x, y, z) => Math.min(0.122 - y, 0.126 - z);
const soleD = (x, y, z) => smax(solid(Math.abs(x), z), Math.abs(y + 0.0005) - 0.0055, 0.004);
const underD = (x, y, z) => { const X = Math.abs(x); let d = jacketBase(X, y, z); return d - 0.0032; };
const underC = (x, y, z) => { const X = Math.abs(x); return Math.min(y - 0.745, 0.128 - X + 0.55 * Math.max(0, 1.36 - y) + 2 * ss(1.33, 1.25, y), 1.60 - y, smax(X - 0.090, (z > 0 ? 1.35 : 1.39) - y, 0.02)); };

// ---- Assemblage ----
await MeshoptSimplifier.ready;
if (process.argv.includes('--bouche')) { for (const x of [0, 0.007, 0.013, 0.020, 0.026]) { let z = 0.12; while (bodyD(x * H, mouthY, z * H) > 0) z -= 0.0002; console.log(x, z.toFixed(4)); } process.exit(); }
const t0 = Date.now(), PIECES = {
corps() {
  const X = axis([[-0.006, 0.142, 0.002], [0.142, 0.66, 0.006], [0.66, 0.735, 0.003], [0.735, 0.94, 0.0015]]);
  const Y = axis([[-0.006, 0.042, 0.0015], [0.042, 0.13, 0.004], [0.13, 1.375, 0.006], [1.375, 1.45, 0.0016], [1.45, 1.52, 0.004], [1.52, 1.80, 0.0024]]);
  const Z = axis([[-0.17, -0.05, 0.005], [-0.05, 0.215, 0.0018]]);
  let M = surface(bodyD, X, Y, Z);
  M = cut(M, (x) => x);
  // Fente de la bouche : le bord haut suit la tête, le bord bas la mâchoire.
  const mw = 0.026 * H;
  M = cut(M, (x) => x - mw, false, (x, y, z) => z > 0.06 && Math.abs(y - mouthY) < 0.02);
  M = cut(M, (x, y) => y - mouthY, false, (x, y, z) => z > 0.05 && x < 0.05);
  const onSlit = (i) => Math.abs(M.P[i * 3 + 1] - mouthY) < 1e-5 && M.P[i * 3] < mw - 1e-5 && M.P[i * 3 + 2] > 0.05, twin = new Map();
  for (let t = 0; t < M.I.length; t += 3) {
    const low = (M.P[M.I[t] * 3 + 1] + M.P[M.I[t + 1] * 3 + 1] + M.P[M.I[t + 2] * 3 + 1]) / 3 < mouthY;
    for (let i = 0; i < 3; i++) { const v = M.I[t + i]; if (!onSlit(v)) continue; if (!low) { M.tag[v] = 1; continue; } if (!twin.has(v)) { twin.set(v, M.P.length / 3); M.P.push(M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]); M.tag.push(-1); } M.I[t + i] = twin.get(v); }
  }
  M = simplify(M, bodyD, 21000);
  return mirror(M);
},
sous: () => half(underD, underC, 0.005, [0.3, 0.70, 1.50], 4500, [0.003, 0.004]),
veste() {
  let M = surface(jacketD, axis([[-0.72, 0.72, 0.005]]), axis([[0.84, 1.53, 0.005]]), axis([[-0.2, 0.2, 0.005]]));
  M = cut(M, jacketC);
  M = cut(M, trim, false);
  M = simplify(M, jacketD, 17000, trim);
  return hem(M, jacketD, 0.005, 0.016);
},
pantalon: () => half(pantsD, pantsC, 0.005, [0.24, 0.26, 1.06], 7000, [0.004, 0.012]),
bandes: () => half(wrapsD, wrapsC, 0.004, [0.2, 0.08, 0.35], 2600, [0.004, 0.006]),
sandales() {
  const a = half(shoeD, shoeC, 0.0035, [0.2, -0.01, 0.15], 2600, [0.004, 0.006]), s = half(soleD, null, 0.003, [0.2, -0.015, 0.015], 1100), n = a.P.length / 3;
  a.sole = a.I.length / 3; a.P.push(...s.P); a.tag.push(...s.tag); for (const i of s.I) a.I.push(i + n);
  return a;
},
brassards: () => half(guardD, guardC, 0.004, [0.72, 1.34, 1.50], 2200, [0.005, 0.010]),
ceinture: () => half(beltD, beltC, 0.005, [0.24, 0.96, 1.08], 1400, [0.006, 0.006]),
};
function half(sdf, cov, step, box, tris, hm = [0.004, 0.014]) {
  let M = surface(sdf, axis([[-step, box[0], step]]), axis([[box[1], box[2], step]]), axis([[box[3] ?? -0.2, box[4] ?? 0.22, step]]));
  M = cut(M, (x) => x); if (cov) M = cut(M, cov);
  M = simplify(M, sdf, tris); return cov ? hem(mirror(M), sdf, ...hm) : mirror(M);
}
// Une pièce par fil d'exécution.
if (!isMainThread) { parentPort.postMessage(PIECES[workerData]()); process.exit(); }
const out = Object.fromEntries(await Promise.all(Object.keys(PIECES).map((n) => new Promise((ok, ko) => {
  new Worker(new URL(import.meta.url), { workerData: n }).on('error', ko).on('message', (M) => {
    console.log(n.padEnd(12), (M.P.length / 3 + '').padStart(6), 'sommets', (M.I.length / 3 + '').padStart(6), 'triangles', ((Date.now() - t0) / 1000).toFixed(0) + ' s'); ok([n, M]);
  });
}))));

// ---- Écriture : positions sur 16 bits, 4 os par sommet, et par triangle ce qui le recouvre ----
const names = Object.keys(rig.bones), bit = Object.fromEntries(Object.keys(GARMENTS).map((g, i) => [g, 1 << i]));
const deep = { veste: (...p) => jacketC(...p) > 0.030, pantalon: (...p) => pantsC(...p) > 0.030 || (wrapsC(...p) > 0.02), sandales: (...p) => shoeC(...p) > 0.018 };
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), data = {};
for (const [name, M] of Object.entries(out)) {
  const n = M.P.length / 3, pos = new Int16Array(n * 3), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4), T = M.I.length / 3, mask = new Uint8Array(T), part = new Uint8Array(T), I = [], nor = new Int8Array(name === 'corps' ? n * 3 : 0);
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map((j) => M.P[i * 3 + j]); p.forEach((v, j) => { pos[i * 3 + j] = Math.round(v * 16000); });
    // Normales de la forme sculptée : plus lisses que celles des triangles simplifiés.
    if (name === 'corps') {
      const a = grad(bodyD, ...p, 0.0015), b = grad(bodyD, ...p, 0.011), k = p[1] > HD[1] - 0.03 ? ss(0.90, 0.97, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) : 0; // crâne : arêtes légères gommées
      const v = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * k), l = Math.hypot(...v); v.forEach((c, j) => { nor[i * 3 + j] = Math.round(c / l * 127); });
    }
    const w = weights(...p, M.tag[i]); let left = 255;
    w.forEach(([b, v], k) => { ji[i * 4 + k] = names.indexOf(b); const q = k === 0 ? 0 : Math.round(v * 255); jw[i * 4 + k] = q; left -= q; }); jw[i * 4] = left;
  }
  for (let t = 0; t < T; t++) {
    const v = [0, 1, 2].map((k) => M.I[t * 3 + k]), c = [0, 1, 2].map((j) => (M.P[v[0] * 3 + j] + M.P[v[1] * 3 + j] + M.P[v[2] * 3 + j]) / 3);
    if (name === 'corps') { if (v.every((i) => underC(M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]) > 0.010)) continue; }
    const q = I.length / 3;
    if (name === 'corps' || name === 'sous') for (const g in deep) if (deep[g](...c)) mask[q] |= bit[g];
    if (name === 'pantalon' && c[1] > 0.925) mask[q] |= bit.veste;
    if (name === 'veste' && trim(...c) > 0) part[q] = 1;
    if (M.sole && t >= M.sole) part[q] = 1;
    I.push(...v);
  }
  data[name] = { n, t: I.length / 3, pos: b64(pos), nor: b64(nor), ji: b64(ji), jw: b64(jw), idx: b64(Uint16Array.from(I)), mask: b64(mask.slice(0, I.length / 3)), part: b64(part.slice(0, I.length / 3)) };
  if (n > 65535) throw new Error(name + ' : trop de sommets');
}
const js = `// Fichier généré par build-body.mjs : ne pas modifier à la main.\nexport const BONES = ${JSON.stringify(names)};\nexport const DATA = ${JSON.stringify(data)};\n`;
writeFileSync(new URL('./body-data.js', import.meta.url), js);
console.log('body-data.js', (js.length / 1e6).toFixed(1), 'Mo');
