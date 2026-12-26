// Poses de main, expressions du visage et signes de mains.

// Raccourci : pouce [opposition, base, milieu, bout] en degrés, puis enroulement 0-1 de chaque
// doigt (index, majeur, annulaire, auriculaire) et écartement en degrés.
// Un doigt peut aussi être donné en angles : [base, milieu, bout].
export const HAND = {
  repos:     { t: [15, 5, 10, 10], c: [0.18, 0.24, 0.3, 0.34], s: 3 },
  ouverte:   { t: [0, -20, 0, 0], c: [0, 0, 0, 0], s: 13 },
  lame:      { t: [10, 28, 25, 20], c: [0.03, 0.03, 0.03, 0.03], s: 0 },
  poing:     { t: [58, 22, 40, 50], c: [1, 1, 1, 1], s: 0 },
  griffe:    { t: [35, -10, 15, 35], c: [[15, 60, 40], [12, 60, 40], [15, 60, 40], [20, 60, 40]], s: 14 },
  prise:     { t: [58, 12, 30, 35], c: [0.78, 0.8, 0.84, 0.88], s: 0 },
  lancer:    { t: [45, 12, 15, 10], c: [[45, 35, 10], [45, 40, 10], 0.95, 1], s: 0 },
  deuxDoigts:{ t: [58, 25, 40, 50], c: [0, 0, 1, 1], s: 0 },
  indexLeve: { t: [30, 0, 5, 0], c: [0, [80, 20, 5], [80, 20, 5], [80, 20, 5]], s: 0 },
  croise:    { t: [25, 12, 15, 10], c: [[80, 62, 15], [80, 62, 15], [80, 62, 15], [80, 62, 15]], s: 0 },
  croiseOuvert: { t: [20, -10, 5, 0], c: [[40, 30, 10], [40, 30, 10], [40, 30, 10], [40, 30, 10]], s: 0 },
  cornes:    { t: [55, 25, 40, 45], c: [0, 1, 1, 0], s: 4 },
  auriculaire: { t: [25, 0, 5, 0], c: [[80, 62, 15], [80, 62, 15], [80, 62, 15], 0], s: 0 },
  toit:      { t: [10, 10, 10, 0], c: [[10, 20, 5], [80, 62, 15], [80, 62, 15], [10, 20, 5]], s: 2 },
  enveloppe: { t: [35, 25, 30, 25], c: [0.55, 0.58, 0.6, 0.62], s: 0 },
};

/** Développe une pose de main en 20 angles. */
export function fingers({ t, c, s }) {
  const out = [...t];
  c.forEach((k, i) => out.push(...(Array.isArray(k) ? k : [k * 88, k * 105, k * 62]), [-1, -0.25, 0.4, 1.1][i] * s));
  return out;
}

// [hauteur sourcils, angle (+ = froncés), paupières, mâchoire, coins de bouche]
export const FACES = {
  neutre:   [0, 0.15, 0.08, 0, 0],
  determine:[-0.5, 0.75, 0.22, 0, -0.25],
  cri:      [-0.6, 0.95, 0.12, 0.95, 0.1],
  effort:   [-0.6, 0.9, 0.5, 0.35, 0.4],
  sourire:  [0.5, -0.1, 0.1, 0.03, 1],
  surprise: [1.2, -0.2, -0.1, 0.6, -0.1],
  douleur:  [-0.2, -0.6, 0.85, 0.5, -0.6],
  concentre:[-0.3, 0.45, 1, 0, -0.1],
};
export const FACE_LABELS = { neutre: 'Neutre', determine: 'Déterminé', cri: 'Cri', effort: 'Effort', sourire: 'Sourire', surprise: 'Surprise', douleur: 'Douleur', concentre: 'Yeux clos' };

// Les douze signes du zodiaque. Positions en longueurs de bras, depuis le milieu des épaules.
// `z` décale une main d'un demi-doigt pour que les doigts s'intercalent.
const up = [0, 1, 0.4], inw = [-1, 0, 0], el = [1, -0.55, 0];
const at = (x, y = 0, z = 0) => [x, -0.33 + y, 0.37 + z];
const both = (hand, o = {}, half = 0.02) => ({
  L: { at: at(0.034, 0, half), f: up, p: inw, elbow: el, hand, ...o },
  R: { at: at(0.034, 0, -half), f: up, p: inw, elbow: el, hand, ...o },
});
export const SIGNS = {
  Rat:      { L: { at: at(0.03), f: up, p: inw, elbow: el, hand: 'deuxDoigts' },
              R: { at: at(0.055, -0.03, 0.02), f: [-0.25, 0.9, 0.35], p: [-1, -0.2, -0.1], elbow: el, hand: 'enveloppe' } },
  Boeuf:    { L: { at: at(0.02, -0.01), f: up, p: inw, elbow: el, hand: 'croiseOuvert' },
              R: { at: at(0.2, 0.13, 0.05), f: [-1, 0.05, 0.1], p: [0, 0, -1], elbow: [1, -0.1, 0], hand: 'lame' } },
  Tigre:    both('indexLeve'),
  Lievre:   { L: { at: at(0.05, -0.03), f: up, p: inw, elbow: el, hand: 'poing' },
              R: { at: at(0.06, 0.08, 0.03), f: [-0.45, 0.85, 0.2], p: [-0.85, -0.45, 0], elbow: [1, -0.3, 0], hand: 'cornes' } },
  Dragon:   both('auriculaire', { f: [-0.05, 0.75, 0.65] }),
  Serpent:  both('croise'),
  Cheval:   both('toit', { at: at(0.1, 0, 0), f: [-0.5, 0.85, 0.15], p: [-0.85, -0.5, 0] }),
  Belier:   both('deuxDoigts', {}, 0.03),
  Singe:    { L: { at: at(0.16, -0.02), f: [-1, 0, 0.15], p: [0, 1, 0], elbow: [1, -0.5, -0.2], hand: 'lame' },
              R: { at: at(0.16, 0.05), f: [-1, 0, 0.15], p: [0, -1, 0], elbow: [1, 0, -0.2], hand: 'lame' } },
  Coq:      both('toit', { at: at(0.12, 0.03, 0), f: [-0.55, 0.35, 0.75], p: [-0.8, -0.1, -0.55] }),
  Chien:    { L: { at: at(0.1, -0.05), f: [-0.8, 0.1, 0.55], p: [0, -1, 0], elbow: [1, -0.5, -0.2], hand: 'poing' },
              R: { at: at(0.16, 0.04), f: [-0.9, 0, 0.4], p: [0, -1, 0], elbow: [1, 0, -0.2], hand: 'lame' } },
  Sanglier: both('poing', { at: at(0.12, 0.05, 0), f: [-0.55, -0.75, 0.3], p: [0.3, -0.45, -0.8], elbow: [1, 0.35, 0] }),
};
export const SIGN_LABELS = { Rat: 'Rat', Boeuf: 'Bœuf', Tigre: 'Tigre', Lievre: 'Lièvre', Dragon: 'Dragon', Serpent: 'Serpent', Cheval: 'Cheval', Belier: 'Bélier', Singe: 'Singe', Coq: 'Coq', Chien: 'Chien', Sanglier: 'Sanglier' };
