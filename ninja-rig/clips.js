// Animations : des poses clés dans le temps, cuites en rotations d'os pour la morphologie du personnage.
import * as THREE from 'three';
import { BASE, pose, flatten, solve, QUAT_AT } from './solver.js';
import { SIGNS, SIGN_LABELS } from './hands.js';

// ---- Mains fréquentes ----
const UPF = [-0.15, 0.8, 0.55], IN = [-0.95, 0, -0.3];
const fist = (at, elbow = [0.7, -0.8, -0.1]) => ({ at, f: UPF, p: IN, elbow, hand: 'poing' });
const hit = (at, p = [0, -1, 0], elbow = [0.8, -0.5, -0.2]) => ({ at, f: [0, 0, 1], p, elbow, hand: 'poing' });

// ---- Poses de base ----
const GUARD = pose(BASE, {
  hip: [0, -0.09, 0], hipRot: [4, -28, 0], spine: [12, 4, 0], head: [-10, 22, 0], face: 'determine',
  L: fist([0.2, -0.06, 0.62]), R: fist([0.17, -0.14, 0.36]),
  fL: { at: [0.04, 0, 0.2], yaw: 8 }, fR: { at: [0.08, 0, -0.24], yaw: 42, pitch: 14 },
});
const SEAL = pose(BASE, {
  hip: [0, -0.07, 0], hipRot: [0, 0, 0], spine: [6, 0, 0], head: [6, 0, 0], face: 'concentre',
  fL: { at: [0.08, 0, 0.06], yaw: 16 }, fR: { at: [0.08, 0, -0.06], yaw: 20 },
});
const RUN = pose(BASE, {
  hip: [0, -0.13, 0], hipRot: [22, 0, 0], spine: [30, 0, 0], head: [-46, 0, 0], face: 'determine',
  // Bras rejetés en arrière, la course ninja classique.
  L: { at: [0.5, -0.3, -0.86], f: [0.1, -0.2, -1], p: [-0.2, 1, -0.2], elbow: [0.7, 0.6, 0], hand: 'lame' },
  R: { at: [0.5, -0.3, -0.86], f: [0.1, -0.2, -1], p: [-0.2, 1, -0.2], elbow: [0.7, 0.6, 0], hand: 'lame' },
});
const AIR = pose(GUARD, {
  air: 1, hip: [0, 0.5, 0], hipRot: [8, 0, 0], spine: [14, 0, 0], head: [-8, 0, 0],
  L: { at: [0.75, -0.1, 0.25], f: [0.6, 0, 0.8], p: [0, -1, 0], hand: 'ouverte' },
  R: { at: [0.75, -0.1, 0.25], f: [0.6, 0, 0.8], p: [0, -1, 0], hand: 'ouverte' },
  fL: { at: [0.04, 0.42, 0.2], yaw: 8, pitch: 35 }, fR: { at: [0.04, 0.12, -0.2], yaw: 8, pitch: 50 },
});
const CROUCH = pose(GUARD, {
  hip: [0, -0.47, -0.06], hipRot: [22, 0, 0], spine: [32, 0, 0], head: [-34, 0, 0],
  L: { at: [0.42, -0.62, 0.42], f: [0, -0.6, 0.8], p: [0, -0.8, -0.6], elbow: [1, 0, -0.4], hand: 'ouverte' },
  R: { at: [0.42, -0.62, 0.42], f: [0, -0.6, 0.8], p: [0, -0.8, -0.6], elbow: [1, 0, -0.4], hand: 'ouverte' },
  fL: { at: [0.06, 0, 0.12], yaw: 18, pitch: 12, knee: 8 }, fR: { at: [0.06, 0, -0.1], yaw: 18, pitch: 28, knee: 8 },
});
const TUCK = pose(AIR, {
  hip: [0, 0.75, 0], hipRot: [20, 0, 0], spine: [45, 0, 0], head: [20, 0, 0], face: 'effort',
  L: { at: [0.32, -0.62, 0.5], f: [-0.3, -0.7, 0.6], p: [-0.4, -0.3, -0.8], elbow: [1, -0.1, -0.2], hand: 'griffe' },
  R: { at: [0.32, -0.62, 0.5], f: [-0.3, -0.7, 0.6], p: [-0.4, -0.3, -0.8], elbow: [1, -0.1, -0.2], hand: 'griffe' },
  fL: { at: [0.02, 0.5, 0.3], yaw: 0, pitch: 25 }, fR: { at: [0.02, 0.5, 0.3], yaw: 0, pitch: 25 },
});
const STAND = pose(BASE, { L: hang(1, 9), R: hang(1, 9) });

// ---- Cycles de locomotion : les deux jambes suivent la même trajectoire, décalées d'un demi-cycle ----
function gait(T, base, stride, body) {
  const n = 8, at = (tab, u) => tab[((u % n) + n) % n], keys = [];
  for (let i = 0; i <= n; i++) {
    const [zl, yl, pl] = at(stride, i), [zr, yr, pr] = at(stride, i + n / 2);
    keys.push([(i / n) * T, pose(base, {
      fL: { at: [-0.03, yl, zl], yaw: 4, pitch: pl }, fR: { at: [-0.03, yr, zr], yaw: 4, pitch: pr },
      ...body((i % n) / n * Math.PI * 2),
    })]);
  }
  return keys;
}
// [avant, hauteur, talon levé]
const SPRINT = [[0.30, 0.02, 0], [0.0, 0, 6], [-0.34, 0, 36], [-0.62, 0.16, 70], [-0.52, 0.42, 82], [-0.1, 0.42, 60], [0.36, 0.34, 22], [0.5, 0.16, 2]];

// ---- Bras relâché : un pendule (angle d'épaule vers l'avant, pliure du coude), sans cible à viser ----
function hang(swing, flex, { out = 7, chest = 0 } = {}) {
  const r = Math.PI / 180, dir = (a, o) => [Math.sin(o * r), -Math.cos(a * r) * Math.cos(o * r), Math.sin(a * r)];
  const up = dir(swing, out), low = dir(swing + flex, out * 0.35), sh = [0.33, -0.022, 0.3 * Math.sin(chest * r)];
  return { at: sh.map((c, i) => c + 0.53 * up[i] + 0.47 * low[i]), f: dir(swing + flex * 1.15, 1), p: [-1, 0, -0.35],
    elbow: [0.3, -Math.sin(swing * r), -Math.cos(swing * r)], hand: 'repos' };
}

// ---- Marche : déroulé du pied (talon, plante, orteils), poids porté d'une jambe sur l'autre, bras en pendule ----
const STANCE = 0.6; // part du cycle où le pied est au sol
const ROLL = [[0, -15], [0.1, 0], [0.28, 0], [0.63, 48], [1, -15]];
const LIFT = [[0, 0], [0.56, 0], [0.76, 0.055], [1, 0]];
const ease = (tab, u) => {
  const i = tab.findIndex((k) => k[0] > u), [a, x] = tab[i - 1], [b, y] = tab[i], k = (u - a) / (b - a);
  return x + (y - x) * k * k * (3 - 2 * k);
};
function step(u) {
  u = ((u % 1) + 1) % 1;
  const A = 0.33, B = -0.4; // posé loin devant, quitté loin derrière ; vitesse constante au sol, donc pas de glissade
  let z = A + (B - A) * (u / STANCE);
  if (u > STANCE) {
    const k = (u - STANCE) / (1 - STANCE), k2 = k * k, k3 = k2 * k;
    z = (2 * k3 - 3 * k2 + 1) * B + (k3 - 2 * k2 + k) * -0.3 + (3 * k2 - 2 * k3) * A + (k3 - k2) * -0.12;
  }
  return { at: [-0.035, ease(LIFT, u), z], yaw: 6, pitch: ease(ROLL, u) };
}
function walk(T, n = 24) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = (i % n) / n, a = u * Math.PI * 2, { cos, sin } = Math;
    // Le buste suit le bassin avec un léger retard, les bras suivent le buste, les mains suivent les bras.
    const pelvis = -7 * cos(a), chest = 6 * cos(a - 0.3), roll = 3 * sin(a + 0.35);
    return [(i / n) * T, pose(STAND, {
      hip: [0.026 * sin(a), -0.03 - 0.012 * cos(2 * a - 0.5), 0.006 * sin(2 * a)],
      hipRot: [3, pelvis, roll], spine: [2 + 1.2 * cos(2 * a - 0.9), chest - pelvis, -roll * 1.35],
      head: [-4 - 0.8 * cos(2 * a - 1.4), -chest * 0.8, roll * 0.3],
      // Le bras droit balance un peu moins : deux côtés identiques font mécanique.
      L: hang(3 - 20 * cos(a - 0.25), 13 - 7 * cos(a - 0.7), { chest: -chest }),
      R: hang(2 + 16 * cos(a - 0.3), 12 + 6 * cos(a - 0.75), { chest, out: 8 }),
      fL: step(u), fR: step(u + 0.5),
    })];
  });
}

const signPose = (s) => pose(SEAL, SIGNS[s]);
const F = (t, type, bone, x) => ({ t, type, bone, ...x });

/**
 * Chaque animation : { label, group, loop, keys: [[temps, pose], ...], events }.
 * events : repères pour le jeu (coup porté, pied au sol, projectile lâché, invulnérabilité...).
 */
export const CLIPS = {
  Repos: { label: 'Repos', group: 'Base', loop: true, keys: [
    [0, STAND], [1.5, pose(STAND, { hip: [0, -0.016, 0], spine: [-3, 0, 0], head: [2, 0, 0], L: hang(1.5, 11, { out: 7.5 }), R: hang(1.5, 11, { out: 7.5 }) })], [3, STAND]] },
  Garde: { label: 'Garde', group: 'Base', loop: true, keys: [
    [0, GUARD],
    [0.45, pose(GUARD, { hip: [0.01, -0.125, 0.015], spine: [15, 3, 0], L: { at: [0.2, -0.03, 0.6] }, R: { at: [0.17, -0.11, 0.35] } })],
    [0.9, GUARD]] },
  Marche: { label: 'Marche', group: 'Base', loop: true, speed: 0.91, keys: walk(1.1),
    events: [F(0, 'pas', 'leftFoot'), F(0.55, 'pas', 'rightFoot')] },
  CourseNinja: { label: 'Course ninja', group: 'Base', loop: true, speed: 7, keys: gait(0.52, RUN, SPRINT, (a) => ({
    hip: [0, -0.12 - 0.035 * Math.sin(2 * a), 0], hipRot: [22, -9 * Math.cos(a), 0], spine: [30, 11 * Math.cos(a), 0] })),
    events: [F(0.03, 'pas', 'leftFoot'), F(0.29, 'pas', 'rightFoot')] },
  Accroupi: { label: 'Accroupi', group: 'Base', loop: true, keys: [
    [0, CROUCH], [0.9, pose(CROUCH, { hip: [0, -0.49, -0.06], spine: [35, 0, 0] })], [1.8, CROUCH]] },

  Saut: { label: 'Saut', group: 'Déplacement', keys: [
    [0, GUARD], [0.2, pose(CROUCH, { hip: [0, -0.36, -0.04], L: { at: [0.6, -0.6, -0.5], elbow: [0.6, 0, -1] }, R: { at: [0.6, -0.6, -0.5], elbow: [0.6, 0, -1] } })],
    [0.32, pose(AIR, { hip: [0, 0.12, 0], spine: [0, 0, 0], fL: { at: [0.02, 0, -0.04], pitch: 62 }, fR: { at: [0.02, 0, -0.1], pitch: 62 },
      L: { at: [0.5, 0.5, 0.5], f: [0.1, 0.9, 0.4], p: [-0.5, 0, 1] }, R: { at: [0.5, 0.5, 0.5], f: [0.1, 0.9, 0.4], p: [-0.5, 0, 1] } })],
    [0.6, pose(AIR, { hip: [0, 0.72, 0] })], [0.86, pose(AIR, { hip: [0, 0.22, 0], fL: { at: [0.05, 0.02, 0.12], pitch: 30 }, fR: { at: [0.05, 0.02, -0.06], pitch: 35 } })],
    [0.98, pose(CROUCH, { hip: [0, -0.4, -0.05] })], [1.3, GUARD]],
    events: [F(0.28, 'decollage'), F(0.94, 'atterrissage')] },
  SaltoArriere: { label: 'Salto arrière', group: 'Déplacement', keys: [
    [0, GUARD], [0.2, pose(CROUCH, { hip: [0, -0.34, -0.06], L: { at: [0.6, -0.6, -0.5], elbow: [0.6, 0, -1] }, R: { at: [0.6, -0.6, -0.5], elbow: [0.6, 0, -1] } })],
    [0.34, pose(AIR, { body: [-28, 0, 0], hip: [0, 0.2, 0], spine: [-14, 0, 0], head: [-20, 0, 0], fL: { at: [0.02, 0.02, 0], pitch: 50 }, fR: { at: [0.02, 0.02, 0], pitch: 50 } })],
    [0.52, pose(TUCK, { body: [-145, 0, 0], hip: [0, 0.75, -0.1] })], [0.7, pose(TUCK, { body: [-265, 0, 0], hip: [0, 0.7, -0.1] })],
    [0.86, pose(AIR, { body: [-345, 0, 0], hip: [0, 0.24, 0], fL: { at: [0.05, 0.04, 0.1], pitch: 25 }, fR: { at: [0.05, 0.04, 0], pitch: 25 } })],
    [0.98, pose(CROUCH, { body: [-360, 0, 0] })], [1.35, pose(GUARD, { body: [-360, 0, 0] })]],
    events: [F(0.3, 'decollage'), F(0.3, 'invulnerable', null, { fin: 0.8 }), F(0.94, 'atterrissage')] },
  Esquive: { label: 'Esquive', group: 'Déplacement', keys: [
    [0, GUARD], [0.16, pose(GUARD, { hip: [-0.2, -0.3, -0.12], hipRot: [6, -38, 0], spine: [20, -12, 22], head: [-6, 40, -12], L: { at: [0.22, 0.02, 0.45] } })],
    [0.34, pose(GUARD, { hip: [-0.22, -0.32, -0.12], hipRot: [6, -38, 0], spine: [24, -12, 24], head: [-6, 40, -12], L: { at: [0.22, 0.02, 0.45] } })], [0.6, GUARD]],
    events: [F(0.08, 'invulnerable', null, { fin: 0.36 })] },
  Blocage: { label: 'Blocage', group: 'Déplacement', keys: [
    [0, GUARD], [0.12, pose(GUARD, { hip: [0, -0.16, -0.04], spine: [18, 0, 0], head: [4, 18, 0], face: 'effort',
      L: { at: [-0.04, 0.12, 0.5], f: [-0.5, 0.85, 0.1], p: [-0.2, 0, -1], elbow: [0.8, -1, 0] }, R: { at: [-0.06, 0.12, 0.42], f: [-0.5, 0.85, 0.1], p: [-0.2, 0, -1], elbow: [0.8, -1, 0] } })],
    [0.5, pose(GUARD, { hip: [0, -0.18, -0.07], spine: [20, 0, 0], head: [6, 18, 0], face: 'effort',
      L: { at: [-0.04, 0.12, 0.47], f: [-0.5, 0.85, 0.1], p: [-0.2, 0, -1], elbow: [0.8, -1, 0] }, R: { at: [-0.06, 0.12, 0.39], f: [-0.5, 0.85, 0.1], p: [-0.2, 0, -1], elbow: [0.8, -1, 0] } })], [0.8, GUARD]],
    events: [F(0.1, 'garde', null, { fin: 0.6 })] },

  ComboPoings: { label: 'Combo poings', group: 'Attaque', keys: [
    [0, GUARD],
    [0.12, pose(GUARD, { hip: [0, -0.1, 0.06], hipRot: [4, -42, 0], spine: [12, -14, 0], head: [-8, 50, 0], L: hit([0.05, 0, 1.25]) })],
    [0.26, pose(GUARD, { hipRot: [4, -10, 0], spine: [12, 6, 0], head: [-8, 8, 0] })],
    [0.4, pose(GUARD, { hip: [0, -0.12, 0.1], hipRot: [6, 30, 0], spine: [14, 28, 0], head: [-10, -46, 0], face: 'cri', R: hit([0.03, 0, 1.3]), fR: { at: [0.08, 0, -0.22], yaw: 0, pitch: 38 } })],
    [0.56, pose(GUARD, { hipRot: [4, 22, 0], spine: [14, 30, 0], head: [-10, -42, 0], L: { at: [0.72, -0.05, 0.3], f: [0.3, 0.2, 1], p: [-1, -0.2, 0.2], elbow: [1, 0.1, -0.5] } })],
    [0.7, pose(GUARD, { hip: [0, -0.12, 0.08], hipRot: [4, -52, 0], spine: [12, -36, 0], head: [-8, 70, 0], face: 'cri',
      L: { at: [-0.06, 0.02, 0.78], f: [-1, 0.05, 0.3], p: [-0.2, -1, -0.1], elbow: [1, 0.1, 0.1] }, fL: { yaw: -22, pitch: 22 } })],
    [0.82, pose(GUARD, { hip: [0, -0.12, 0.06], hipRot: [4, -52, 0], spine: [12, -36, 0], head: [-8, 68, 0], L: { at: [-0.12, 0.02, 0.68], f: [-1, 0.05, 0.1], p: [-0.1, -1, -0.3], elbow: [1, 0.1, 0.1] }, fL: { yaw: -22, pitch: 22 } })],
    [1.15, GUARD]],
    events: [F(0.12, 'coup', 'leftHand', { force: 1 }), F(0.4, 'coup', 'rightHand', { force: 2 }), F(0.7, 'coup', 'leftHand', { force: 3 })] },
  CoupDePied: { label: 'Coup de pied circulaire', group: 'Attaque', keys: [
    [0, GUARD],
    [0.2, pose(GUARD, { hip: [0.06, -0.05, 0.06], hipRot: [0, 10, 0], spine: [6, 8, 6], head: [-6, -12, 0], fL: { yaw: 34 }, fR: { at: [0.12, 0.5, 0.12], yaw: 12, pitch: 40, knee: 25 } })],
    [0.34, pose(GUARD, { hip: [0.12, -0.04, 0.1], hipRot: [-8, 62, 20], spine: [0, -22, 14], head: [0, -36, -16], face: 'cri',
      L: { at: [0.3, 0.02, 0.42] }, R: { at: [0.65, -0.55, -0.1], f: [0.2, -0.9, 0.2], p: [-1, 0, 0], elbow: [0.5, 0, -1] },
      fL: { yaw: 70, pitch: 12 }, fR: { at: [-0.24, 1.02, 0.94], yaw: -40, pitch: 20, knee: 20 } })],
    [0.42, pose(GUARD, { hip: [0.12, -0.04, 0.1], hipRot: [-8, 78, 18], spine: [0, -26, 12], head: [0, -46, -14], face: 'cri',
      L: { at: [0.3, 0.02, 0.42] }, R: { at: [0.65, -0.55, -0.1], f: [0.2, -0.9, 0.2], p: [-1, 0, 0], elbow: [0.5, 0, -1] },
      fL: { yaw: 74, pitch: 12 }, fR: { at: [-0.5, 0.95, 0.8], yaw: -60, pitch: 25, knee: 20 } })],
    [0.6, pose(GUARD, { hip: [0.06, -0.05, 0.06], hipRot: [0, 26, 0], spine: [6, -4, 4], head: [-6, -18, 0], fL: { yaw: 40 }, fR: { at: [0.04, 0.4, 0.2], yaw: 0, pitch: 35 } })],
    [0.95, GUARD]],
    events: [F(0.34, 'coup', 'rightFoot', { force: 4, fin: 0.44 })] },
  Balayage: { label: 'Balayage', group: 'Attaque', keys: [
    [0, GUARD], [0.22, pose(CROUCH, { hip: [0.02, -0.52, -0.05], hipRot: [18, -30, 0] })],
    // Tour complet sur la jambe gauche, pliée ; la droite reste tendue au ras du sol.
    ...[0, 120, 240, 360].map((r, i) => [0.36 + i * 0.12, pose(CROUCH, { body: [0, r, 0], hip: [0, -0.52, 0], hipRot: [20, -8, 0], spine: [32, -8, 0], face: 'effort',
      fL: { at: [-0.06, 0, 0.1], yaw: 24, pitch: 30, knee: 12 }, fR: { at: [0.62, 0.02, 0.18], yaw: 50, pitch: 8, knee: 0 } })]),
    [0.88, pose(CROUCH, { body: [0, 360, 0], hip: [0, -0.4, 0] })], [1.2, pose(GUARD, { body: [0, 360, 0] })]],
    events: [F(0.36, 'coup', 'rightFoot', { force: 2, fin: 0.72, effet: 'fait-tomber' })] },
  LancerKunai: { label: 'Lancer de kunai', group: 'Attaque', prop: 'kunai', keys: [
    [0, pose(GUARD, { R: { hand: 'lancer' } })],
    [0.24, pose(GUARD, { hip: [0, -0.1, -0.05], hipRot: [0, -46, 0], spine: [-4, -30, -6], head: [-4, 66, 0], L: { at: [0.2, 0.05, 0.85], f: [0, 0.3, 1], p: [-0.3, -1, 0], hand: 'ouverte' },
      R: { at: [0.62, 0.4, -0.25], f: [0.1, 1, -0.3], p: [-0.3, 0.3, 1], elbow: [1, -0.2, -0.4], hand: 'lancer' } })],
    [0.38, pose(GUARD, { hip: [0, -0.13, 0.12], hipRot: [8, 24, 0], spine: [22, 30, 0], head: [-18, -46, 0], face: 'cri', L: { at: [0.5, -0.5, 0.1], f: [0, -0.4, 1], p: [-1, 0, 0], elbow: [0.6, 0, -1] },
      R: { at: [0.12, 0.08, 1.22], f: [-0.05, 0.05, 1], p: [-0.2, -1, 0], elbow: [1, -0.3, 0], hand: 'ouverte' }, fR: { at: [0.08, 0, -0.2], yaw: 8, pitch: 42 } })],
    [0.52, pose(GUARD, { hip: [0, -0.14, 0.12], hipRot: [8, 28, 0], spine: [28, 34, 0], head: [-22, -50, 0], L: { at: [0.5, -0.5, 0.05], f: [0, -0.4, 1], p: [-1, 0, 0], elbow: [0.6, 0, -1] },
      R: { at: [-0.1, -0.4, 0.95], f: [-0.2, -0.45, 0.9], p: [-0.4, -0.8, -0.4], elbow: [1, -0.1, 0], hand: 'ouverte' }, fR: { at: [0.08, 0, -0.2], yaw: 8, pitch: 42 } })],
    [0.95, pose(GUARD, { R: { hand: 'lancer' } })]],
    events: [F(0.37, 'lacher', 'rightHand')] },

  Signes: { label: 'Suite de signes', group: 'Technique', keys: [
    [0, GUARD],
    ...['Serpent', 'Belier', 'Singe', 'Sanglier', 'Cheval', 'Tigre'].flatMap((s, i) => [[0.3 + i * 0.32, signPose(s)], [0.46 + i * 0.32, signPose(s)]]),
    [2.4, signPose('Tigre')], [2.8, GUARD]],
    events: ['Serpent', 'Belier', 'Singe', 'Sanglier', 'Cheval', 'Tigre'].map((s, i) => F(+(0.3 + i * 0.32).toFixed(2), 'signe', null, { signe: s })).concat(F(2.3, 'technique')) },
  FrappePaume: { label: 'Frappe de paume chargée', group: 'Technique', prop: 'energie', keys: [
    [0, GUARD],
    ...[0.35, 0.65, 0.95].map((t, i) => [t, pose(GUARD, { hip: [0, -0.2 - i * 0.01, -0.06], hipRot: [6, -48, 0], spine: [16, -20, 0], head: [6, 26, 0], face: i ? 'effort' : 'determine',
      R: { at: [0.42, -0.52, 0.12], f: [0.2, -0.05, 1], p: [0, 1, 0], elbow: [0.6, -0.2, -1], hand: 'griffe' },
      L: { at: [-0.36 + (i % 2) * 0.05, -0.2 + (i % 2) * 0.05, 0.3], f: [-1, -0.15, -0.1], p: [0, -1, 0], elbow: [1, 0.1, 0.4], hand: 'griffe' } })]),
    [1.04, pose(GUARD, { hip: [0, -0.21, 0.09], hipRot: [9, -10, 0], spine: [17, 6, 0], head: [-5, -10, 0], face: 'cri',
      L: { at: [0.42, -0.45, 0.25], f: [-0.2, -0.2, 1], p: [-0.9, -0.4, 0], elbow: [1, 0, -0.5], hand: 'ouverte' },
      R: { at: [0.3, -0.25, 0.65], f: [0, 0.5, 1], p: [0, -0.2, 0.8], elbow: [0.8, -0.6, -0.3], hand: 'griffe' }, fR: { at: [0.08, 0, -0.28], yaw: 20, pitch: 30 } })],
    [1.12, pose(GUARD, { hip: [0, -0.22, 0.22], hipRot: [12, 26, 0], spine: [18, 34, 0], head: [-16, -50, 0], face: 'cri',
      L: { at: [0.6, -0.35, -0.5], f: [0.3, -0.5, -0.8], p: [-1, 0, 0], elbow: [0.8, 0.1, -0.4], hand: 'ouverte' },
      R: { at: [0.02, 0, 1.28], f: [0, 0.9, 0.55], p: [0, -0.55, 0.9], elbow: [0.8, -0.6, 0], hand: 'griffe' }, fL: { at: [0.04, 0, 0.36] }, fR: { at: [0.08, 0, -0.3], yaw: 4, pitch: 46 } })],
    [1.45, pose(GUARD, { hip: [0, -0.23, 0.23], hipRot: [12, 28, 0], spine: [18, 36, 0], head: [-16, -52, 0], face: 'cri',
      L: { at: [0.6, -0.35, -0.52], f: [0.3, -0.5, -0.8], p: [-1, 0, 0], elbow: [0.8, 0.1, -0.4], hand: 'ouverte' },
      R: { at: [0.02, 0, 1.3], f: [0, 0.9, 0.55], p: [0, -0.55, 0.9], elbow: [0.8, -0.6, 0], hand: 'griffe' }, fL: { at: [0.04, 0, 0.36] }, fR: { at: [0.08, 0, -0.3], yaw: 4, pitch: 46 } })],
    [1.68, pose(GUARD, { hip: [0, -0.15, 0.1], L: { at: [0.48, -0.5, 0.25], f: [0, 0, 1], p: [-1, 0, 0], elbow: [0.6, -0.4, -0.8], hand: 'ouverte' } })],
    [2.0, GUARD]],
    events: [F(0.35, 'charge', 'rightHand', { fin: 1.0 }), F(1.12, 'coup', 'rightHand', { force: 8, fin: 1.3 })] },

  Encaisser: { label: 'Encaisser un coup', group: 'Réaction', keys: [
    [0, GUARD], [0.09, pose(GUARD, { hip: [0, -0.13, -0.14], hipRot: [-8, -34, 0], spine: [-22, -14, 6], head: [-24, 6, 10], face: 'douleur', L: { at: [0.45, -0.2, 0.55], f: [0, 0.4, 1], hand: 'ouverte' }, R: { at: [0.5, -0.3, 0.3], f: [0, 0.4, 1], hand: 'ouverte' } })],
    [0.28, pose(GUARD, { hip: [0, -0.2, -0.1], hipRot: [10, -30, 0], spine: [32, -4, 0], head: [10, 14, 0], face: 'douleur', L: { at: [0.3, -0.4, 0.42], f: [-0.4, 0.2, 1] }, R: { at: [0.15, -0.5, 0.3], f: [-0.6, 0.1, 0.8] } })], [0.65, GUARD]] },
  KO: { label: 'K.-O.', group: 'Réaction', keys: [
    [0, GUARD], [0.12, pose(GUARD, { hip: [0, -0.1, -0.12], hipRot: [-10, -20, 0], spine: [-25, -10, 0], head: [-30, 0, 0], face: 'douleur', L: { at: [0.6, 0.05, 0.4], hand: 'ouverte' }, R: { at: [0.6, 0, 0.3], hand: 'ouverte' } })],
    [0.42, pose(BASE, { air: 1, body: [-58, 0, 0], hip: [0, -0.42, -0.35], hipRot: [0, 0, 0], spine: [18, 0, 0], head: [10, 0, 0], face: 'douleur',
      L: { at: [0.8, 0.1, 0.45], f: [0.7, 0.2, 0.6], p: [0, -1, 0.3], hand: 'ouverte' }, R: { at: [0.8, 0.1, 0.45], f: [0.7, 0.2, 0.6], p: [0, -1, 0.3], hand: 'ouverte' },
      fL: { at: [0.08, 0.12, 0.42], yaw: 10, pitch: 20 }, fR: { at: [0.08, 0.2, 0.34], yaw: 10, pitch: 25 } })],
    ...[[0.62, 0, 0.24], [0.76, 0.05, 0.2], [0.9, 0, 0.1], [2.2, 0, 0.1]].map(([t, up, kn]) => [t, pose(BASE, { air: 1, body: [-90, 0, 0], hip: [0, -0.875 + up, -0.45], spine: [0, 0, 0], head: [t > 0.8 ? -4 : 14, t > 0.8 ? 24 : 0, 0], face: 'douleur',
      L: { at: [1.18, -0.42, -0.02], f: [0.9, -0.4, 0], p: [0, 0, 1], elbow: [0, -1, -0.3], hand: 'repos' }, R: { at: [1.1, -0.55, -0.02], f: [0.9, -0.5, 0], p: [0, 0, 1], elbow: [0, -1, -0.3], hand: 'repos' },
      fL: { at: [0.12, kn * 0.25, 0.02], yaw: 24, pitch: 40, knee: 0 }, fR: { at: [0.14, kn, kn * 0.3], yaw: 26, pitch: 35, knee: 0 } })])],
    events: [F(0.6, 'au-sol')] },
};
for (const [s, label] of Object.entries(SIGN_LABELS))
  CLIPS['Signe_' + s] = { label, group: 'Signes', loop: true, keys: [[0, signPose(s)], [1.2, pose(signPose(s), { hip: [0, -0.078, 0], spine: [7, 0, 0] })], [2.4, signPose(s)]] };

export const durationOf = (c) => c.keys.at(-1)[0];

// Interpolation cubique monotone : fluide, sans jamais dépasser les poses clés (un pied au sol y reste).
export function sampler(clip) {
  if (clip._s) return clip._s;
  const T = clip.keys.map((k) => k[0]), Y = clip.keys.map((k) => flatten(k[1])), n = T.length, w = Y[0].length;
  for (let i = 1; i < n; i++) for (const q of QUAT_AT) {
    let dot = 0;
    for (let j = 0; j < 4; j++) dot += Y[i][q + j] * Y[i - 1][q + j];
    if (dot < 0) for (let j = 0; j < 4; j++) Y[i][q + j] *= -1;
  }
  const sl = (i, j) => (Y[i + 1][j] - Y[i][j]) / (T[i + 1] - T[i]);
  const M = Y.map((_, i) => Y[0].map((_, j) => {
    let a, b, ha, hb;
    if (i > 0 && i < n - 1) [a, b, ha, hb] = [sl(i - 1, j), sl(i, j), T[i] - T[i - 1], T[i + 1] - T[i]];
    else if (clip.loop) [a, b, ha, hb] = [sl(n - 2, j), sl(0, j), T[n - 1] - T[n - 2], T[1] - T[0]];
    else return 0;
    if (a * b <= 0) return 0;
    const w1 = 2 * hb + ha, w2 = hb + 2 * ha;
    return (w1 + w2) / (w1 / a + w2 / b);
  }));
  return (clip._s = (t) => {
    let i = 0;
    while (i < n - 2 && t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = Math.min(1, Math.max(0, (t - T[i]) / h)), u2 = u * u, u3 = u2 * u;
    const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, c = -2 * u3 + 3 * u2, d = (u3 - u2) * h, out = new Array(w);
    for (let j = 0; j < w; j++) out[j] = a * Y[i][j] + b * M[i][j] + c * Y[i + 1][j] + d * M[i + 1][j];
    return out;
  });
}

const MOVES = /^(hips|(left|right)(Brow|MouthCorner))$/, STATIC = /Eye$/;

/** Cuit une animation pour ce squelette. */
export function bakeClip(rig, name, fps = CLIPS[name].speed > 3 ? 60 : 30) { // 60 im/s pour la course, trop rapide pour 30
  const c = CLIPS[name], T = durationOf(c), n = Math.round(T * fps), at = sampler(c);
  const names = Object.keys(rig.bones).filter((b) => !STATIC.test(b));
  const times = [], rot = names.map(() => []), pos = names.map(() => []), last = names.map(() => null);
  for (let f = 0; f <= n; f++) {
    const t = (f / n) * T;
    times.push(t);
    solve(rig, at(t));
    names.forEach((b, i) => {
      const { quaternion: q, position: p } = rig.bones[b];
      if (last[i] && last[i].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      last[i] = q.clone();
      rot[i].push(q.x, q.y, q.z, q.w);
      if (MOVES.test(b)) pos[i].push(p.x, p.y, p.z);
    });
  }
  rig.reset();
  const tracks = [];
  names.forEach((b, i) => {
    tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, rot[i]));
    if (pos[i].length) tracks.push(new THREE.VectorKeyframeTrack(b + '.position', times, pos[i]));
  });
  const clip = new THREE.AnimationClip(name, T, tracks).optimize();
  clip.userData = { loop: !!c.loop, events: c.events ?? [], speed: c.speed ?? 0 };
  return clip;
}
export const bakeAll = (rig) => Object.keys(CLIPS).map((n) => bakeClip(rig, n));
