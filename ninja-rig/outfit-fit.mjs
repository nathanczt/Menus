// Réglages d'ajustement : comment chaque morceau de la tenue passe de sa pose d'origine (bras en A, jambes écartées)
// à la pose du squelette (bras en T, jambes droites), et à quels os il tient.
import { REST_POSE as R, bodyD, weights } from './build-body.mjs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Interpolation entre des repères [entrée, sortie]. */
const curve = (pts) => (v) => { let i = 0; while (i < pts.length - 2 && v > pts[i + 1][0]) i++; const [a, b] = pts[i], [c, d] = pts[i + 1]; return b + ((v - a) / (c - a)) * (d - b); };
const top4 = (w) => { const t = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, e) => a + e[1], 0); return t.map(([n, v]) => [n, v / s]); };
/** Moyenne des poids autour du point : plis plus larges, pour un tissu ample. */
const soft = (points) => { const w = {}; for (const p of points) for (const [n, v] of weights(...p)) w[n] = (w[n] ?? 0) + v; return top4(w); };
const mirrored = (f) => (p) => { const s = p[0] < 0 ? -1 : 1, q = f([p[0] * s, p[1], p[2]]); return [q[0] * s, q[1], q[2]]; };

/** Écarte du corps ce qui le touche ou y entre, en gardant l'ordre des couches : [-3 cm, +3 cm] devient [gap, 3 cm]. */
export const outside = (q, gap) => {
  const d = bodyD(...q), far = 0.03; if (d >= far) return q;
  const e = 0.002, g = [0, 1, 2].map((j) => { const a = [...q], b = [...q]; a[j] += e; b[j] -= e; return bodyD(...a) - bodyD(...b); }), l = Math.hypot(...g) || 1;
  const to = gap + (Math.max(d, -far) + far) / (2 * far) * (far - gap);
  return q.map((v, j) => v + (g[j] / l) * (to - d));
};
const mix = (a, b, t) => { const w = {}; for (const [n, v] of a) w[n] = v * (1 - t); for (const [n, v] of b) w[n] = (w[n] ?? 0) + v * t; return top4(w); };

// ---- Veste ----
const SH = [0.175, 1.40], AX = [0.515, -0.857], A = R.leftUpperArm, ANGLE = Math.atan2(0.857, 0.515), K = 0.82;
const torsoY = curve([[0.97, 0.985], [1.1, 1.09], [1.40, 1.385], [1.515, 1.478], [1.63, 1.572]]);
const torso = mirrored(([x, y, z]) => { const k = 0.90 - 0.06 * ss(1.42, 1.50, y); return [x * k, torsoY(y), z * k - 0.004]; });
const along = (x, y) => (x - SH[0]) * AX[0] + (y - SH[1]) * AX[1];
/** Lève le tissu autour de l'épaule : w = 0 bras en A, w = 1 bras en T. */
const lift = (W) => mirrored(([x, y, z]) => {
  const s = along(x, y), u = (x - SH[0]) * -AX[1] + (y - SH[1]) * AX[0], t = clamp((s - 0.07) / 0.53, 0, 1), c = torso([SH[0], SH[1], 0]);
  const X = s * K, Y = (u + 0.019 * ss(0, 0.1, s)) * K, a = -ANGLE * (1 - W);
  return [c[0] + (A[0] - c[0]) * W + X * Math.cos(a) - Y * Math.sin(a), c[1] + (A[1] - c[1]) * W + X * Math.sin(a) + Y * Math.cos(a), (z - 0.045 * t * t) * (0.86 - 0.04 * ss(0, 0.2, s)) + A[2]];
});
const sleeve = lift(1);
const sleeveW = ([x, y, z]) => { const s = x < 0 ? -1 : 1, X = Math.abs(x), Y = clamp(y, A[1] - 0.05, A[1] + 0.04), g = 0.035 * ss(0.22, 0.32, X); return soft([-1, 0, 1].map((k) => [s * Math.min(X + k * g, 0.668), Y, z * 0.3 - 0.007])); };
const vestW = ([x, y, z]) => weights(clamp(x, -0.130, 0.130), Math.min(y, 1.44), z);
const collarW = ([, y]) => { const n = 0.75 * ss(1.41, 1.52, y); return [['upperChest', 1 - n], ['neck', n]]; };
const padW = ([x]) => { const s = x > 0 ? 'left' : 'right'; return [[s + 'Shoulder', 0.55], [s + 'UpperArmTwist', 0.45]]; };

const seam = curve([[0.98, 0.220], [1.02, 0.219], [1.06, 0.211], [1.10, 0.208], [1.24, 0.206], [1.30, 0.204], [1.46, 0.150]]);
function jacket({ min, max }) {
  const X = Math.min(Math.abs(min[0]), Math.abs(max[0])), across = min[0] < 0 && max[0] > 0;
  if (max[0] - min[0] > 0.9) return { // chemise et manches d'un seul tenant : `m` vaut 0 sur le torse, 1 sur la manche
    seed: ([x, y]) => (Math.abs(x) > seam(y) ? 1 : 0),
    gap: 0.006, warp: (p, m) => (m <= 0 ? torso(p) : m >= 1 ? sleeve(p) : torso(p).map((v, j) => v + (lift(m)(p)[j] - v) * ss(0, 0.6, m))),
    weights: (q, p, m) => mix(vestW(q), sleeveW(q), m),
    split: 1.235, // sous cette hauteur, manche et flanc sont soudés dans le modèle d'origine : on les sépare
    drop: ([x, y]) => y > 1.05 && y < 1.40 && Math.abs(x) < 0.12, // milieu du torse, invisible sous le gilet
  };
  if (!across && X > 0.29) return { gap: 0.008, warp: sleeve, weights: sleeveW };
  if (!across && X > 0.125 && min[1] > 1.34) return { both: true, gap: 0.016, warp: lift(0.5), weights: padW };
  if (min[1] > 1.44) return { warp: torso, weights: collarW };
  return { gap: 0.014, warp: torso, weights: vestW };
}

// ---- Pantalon : jambes ramenées à la verticale des hanches ----
const centre = curve([[0.28, 0.142], [0.46, 0.120], [0.66, 0.108], [0.75, 0.101]]), height = curve([[0.28, 0.262], [0.60, 0.61], [0.70, 0.735], [0.80, 0.815], [1.05, 1.043]]);
const width = curve([[0.3, 0.74], [0.60, 0.80], [0.85, 0.89], [1.05, 0.90]]);
const trousers = mirrored(([x, y, z]) => {
  const k = width(y), leg = ss(0.76, 0.64, y), cx = centre(y) * k, pull = Math.min(1, x / 0.03) * (1 - leg) + leg; // la couture du milieu reste au milieu
  return [x * k + (R.leftUpperLeg[0] - cx) * leg * pull, height(y), z * (k + 0.09 * ss(0.65, 0.9, y))];
});
const trousersW = ([x, y, z]) => { const g = 0.03 * ss(0.72, 0.60, y); return soft([-1, 0, 1].map((k) => [x, y + k * g, z * 0.6])); };
// Sous les bandages de la cuisse droite, le tissu est serré : il ne doit jamais passer par-dessus.
const tight = ([x, y, z]) => { const k = x < 0 ? 1 - 0.16 * ss(0.425, 0.45, y) * ss(0.665, 0.64, y) : 1, c = -centre(y); return trousers([c + (x - c) * k, y, z * k]); };
function pants({ min, max }) {
  if (max[1] - min[1] > 0.6 && min[0] < -0.2) return { gap: 0.004, warp: tight, weights: trousersW };
  if (min[0] < -0.255 && max[1] < 0.7) return { gap: 0.006, warp: trousers, weights: () => [['rightUpperLeg', 1]] }; // étui rigide
  if (min[1] > 0.96) return { gap: 0.006, warp: trousers, weights: () => [['hips', 1]] }; // ceinture, passants, plaque
  return { gap: max[0] < 0 && min[1] > 0.43 && max[1] < 0.66 ? 0.012 : 0.006, warp: trousers, weights: trousersW }; // bandages et sangle : par-dessus le tissu
}

export const PIECES = {
  veste: { file: './tenue/source/veste.glb', triangles: 62000, fit: jacket },
  pantalon: { file: './tenue/source/pantalon.glb', triangles: 36000, fit: pants },
};
