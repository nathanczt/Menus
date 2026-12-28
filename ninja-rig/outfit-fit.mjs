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

/** Écarte du corps ce qui le touche ou y entre, en gardant l'ordre des couches : [-far, +far] devient [gap, far]. */
export const outside = (q, gap, far = 0.03) => {
  const d = bodyD(...q); if (d >= far) return q;
  const e = 0.002, g = [0, 1, 2].map((j) => { const a = [...q], b = [...q]; a[j] += e; b[j] -= e; return bodyD(...a) - bodyD(...b); }), l = Math.hypot(...g) || 1;
  const to = gap + (Math.max(d, -far) + far) / (2 * far) * (far - gap);
  return q.map((v, j) => v + (g[j] / l) * (to - d));
};
const mix = (a, b, t) => { const w = {}; for (const [n, v] of a) w[n] = v * (1 - t); for (const [n, v] of b) w[n] = (w[n] ?? 0) + v * t; return top4(w); };

// ---- Veste ----
const SH = [0.175, 1.40], AX = [0.515, -0.857], A = R.leftUpperArm, ANGLE = Math.atan2(0.857, 0.515), K = 0.82;
const torsoY = curve([[0.97, 0.985], [1.1, 1.09], [1.40, 1.385], [1.515, 1.478], [1.63, 1.572]]);
/** Largeur du buste : cintrée à la taille, l'ourlet couvre juste la ceinture. */
const waist = curve([[0.97, 0.80], [1.08, 0.775], [1.22, 0.80], [1.34, 0.835], [1.63, 0.84]]);
const torso = mirrored(([x, y, z]) => { const k = waist(y); return [x * k, torsoY(y), z * (k + 0.03) - 0.004]; });
const along = (x, y) => (x - SH[0]) * AX[0] + (y - SH[1]) * AX[1];
/** Lève le tissu autour de l'épaule : w = 0 bras en A, w = 1 bras en T. */
const lift = (W) => mirrored(([x, y, z]) => {
  const s = along(x, y), u = (x - SH[0]) * -AX[1] + (y - SH[1]) * AX[0], t = clamp((s - 0.07) / 0.53, 0, 1), c = torso([SH[0], SH[1], 0]);
  const X = s * K, Y = (u + 0.019 * ss(0, 0.1, s)) * (K - 0.13 * ss(0.05, 0.22, s)), a = -ANGLE * (1 - W);
  return [c[0] + (A[0] - c[0]) * W + X * Math.cos(a) - Y * Math.sin(a), c[1] + (A[1] - c[1]) * W + X * Math.sin(a) + Y * Math.cos(a), (z - 0.045 * t * t) * (0.86 - 0.13 * ss(0, 0.22, s)) + A[2]];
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
// `m` : jambe à laquelle tient le tissu (1 gauche, -1 droite, 0 bassin). Elle vient du modèle, pas de la position :
// les deux cuisses se touchent, et l'intérieur de l'une ne doit jamais suivre l'autre.
const CROTCH = 0.655; // entrejambe du modèle d'origine
const centre = curve([[0.28, 0.142], [0.46, 0.120], [0.66, 0.108], [0.75, 0.101]]);
const height = curve([[0.28, 0.272], [0.39, 0.400], [0.44, 0.522], [0.58, 0.675], [CROTCH, 0.760], [0.75, 0.830], [0.85, 0.900], [0.96, 0.968], [1.05, 1.043]]);
const width = curve([[0.3, 0.84], [0.45, 0.92], [0.65, 0.92], [0.85, 0.91], [1.05, 0.88]]);
/** Bord intérieur de la jambe : dans le modèle, puis sur notre corps (1 cm devant l'intérieur de la cuisse). */
const innerFrom = curve([[0.34, 0.062], [0.37, 0.060], [0.40, 0.040], [0.43, 0.018], [0.47, 0.004], [CROTCH, 0]]);
const innerTo = curve([[0.32, 0.034], [0.42, 0.033], [0.50, 0.030], [0.60, 0.023], [0.68, 0.014], [0.76, 0.004]]);
const trousers = ([x, y, z], m = 0) => {
  const s = m || (x < 0 ? -1 : 1), X = x * s, Y = height(y), k = width(y), c = centre(y), low = ss(0.70, 0.62, y), leg = ss(0.80, 0.64, y);
  const inner = X < c ? k + ((R.leftUpperLeg[0] - innerTo(Y)) / (c - innerFrom(y)) - k) * low : k;
  const pull = Math.min(1, Math.max(0, X) / 0.03), hold = m ? 1 : pull + (1 - pull) * ss(0.675, 0.640, y); // la couture du milieu reste au milieu
  const free = X * k, set = R.leftUpperLeg[0] + (X - c) * inner;
  return [s * (free + (set - free) * leg * hold), Y, z * (k + 0.09 * ss(0.65, 0.9, y))];
};
const trousersW = ([x, y, z], [, y0], m = 0) => {
  const s = m || (x < 0 ? -1 : 1), low = m ? 1 : ss(0.72, 0.64, y0), X = Math.max(x * s, 0.013 * low), g = 0.03 * ss(0.80, 0.70, y);
  const seat = 0.55 * ss(0.57, CROTCH, y0) * ss(0.07, 0, X); // le fond du pantalon tient aussi au bassin
  return mix(soft([-1, 0, 1].map((k) => [s * X, y + k * g, z * 0.6])), [['hips', 1]], seat);
};
// Sous les bandages de la cuisse droite, le tissu est serré : il ne doit jamais passer par-dessus.
const tight = ([x, y, z], m) => { const k = x < 0 && m !== 1 ? 1 - 0.16 * ss(0.425, 0.45, y) * ss(0.665, 0.64, y) : 1, c = -centre(y); return trousers([c + (x - c) * k, y, z * k], m); };
function pants({ min, max }) {
  const far = 0.012, m = max[1] < 0.67 ? (min[0] + max[0] > 0 ? 1 : -1) : 0, on = { far, warp: (p) => trousers(p, m), weights: (q, p) => trousersW(q, p, m) };
  if (max[1] - min[1] > 0.6 && min[0] < -0.2) return { legs: 0.63, far, gap: 0.004, push: ([x, y]) => (x < 0 ? 1 - ss(0.415, 0.44, y) * ss(0.69, 0.665, y) : 1), warp: tight, weights: trousersW };
  if (min[0] < -0.255 && max[1] < 0.7) return { ...on, gap: 0.006, weights: () => [['rightUpperLeg', 1]] }; // étui rigide
  if (min[1] > 0.96) return { gap: 0.006, warp: trousers, weights: () => [['hips', 1]] }; // ceinture, passants, plaque
  if (max[0] < 0 && min[1] > 0.43 && max[1] < 0.66) return on; // bandages et sangle : couches fines, déjà au large du corps
  return { ...on, gap: 0.006 };
}

export const PIECES = {
  veste: { file: './tenue/source/veste.glb', triangles: 62000, fit: jacket },
  pantalon: { file: './tenue/source/pantalon.glb', triangles: 36000, fit: pants },
};
