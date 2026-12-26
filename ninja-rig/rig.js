// Squelette humanoïde : os, articulations, limites, morphologie, points d'attache.
//
// Conventions
//   - mètres, +Y vers le haut, le personnage regarde +Z, sa gauche est +X
//   - pose de repos en T, paumes vers le sol, toutes les rotations locales à zéro
//   - noms d'os VRM 1.0 (reconnus par Unity Humanoid, Godot, Blender/VRM)
//   - le côté droit est le miroir du gauche : rotation (x, y, z) -> (x, -y, -z)
import * as THREE from 'three';

export const MORPHS = {
  height:    { label: 'Taille (m)',        min: 1.0, max: 2.2, def: 1.75 },
  head:      { label: 'Tête',              min: 0.8, max: 1.6, def: 1.1 },
  torso:     { label: 'Longueur du buste', min: 0.8, max: 1.2, def: 1 },
  legs:      { label: 'Longueur des jambes', min: 0.7, max: 1.25, def: 1 },
  arms:      { label: 'Longueur des bras', min: 0.75, max: 1.25, def: 1 },
  shoulders: { label: 'Épaules',           min: 0.7, max: 1.5, def: 1 },
  hips:      { label: 'Bassin',            min: 0.75, max: 1.4, def: 1 },
  hands:     { label: 'Mains',             min: 0.8, max: 1.4, def: 1.05 },
  feet:      { label: 'Pieds',             min: 0.8, max: 1.4, def: 1 },
  bulk:      { label: 'Musculature',       min: 0.7, max: 1.7, def: 1 },
  belly:     { label: 'Ventre',            min: 0.8, max: 2, def: 1 },
};

export const MORPH_PRESETS = {
  'Adulte':     {},
  'Adolescent': { height: 1.56, head: 1.25, legs: 0.95, shoulders: 0.88, bulk: 0.86 },
  'Kunoichi':   { height: 1.66, head: 1.13, legs: 1.05, shoulders: 0.86, hips: 1.08, hands: 0.95, feet: 0.92, bulk: 0.83 },
  'Colosse':    { height: 2.05, head: 0.95, shoulders: 1.32, arms: 1.06, hips: 1.15, hands: 1.25, feet: 1.15, bulk: 1.42, belly: 1.15 },
  'Enfant':     { height: 1.18, head: 1.55, torso: 0.95, legs: 0.8, arms: 0.86, shoulders: 0.82, hands: 1.1, bulk: 0.95 },
  'Costaud':    { height: 1.72, head: 1.1, legs: 0.9, shoulders: 1.2, hips: 1.3, bulk: 1.35, belly: 1.8 },
};

export const fullMorph = (m = {}) =>
  Object.fromEntries(Object.entries(MORPHS).map(([k, d]) => [k, m[k] ?? d.def]));

// Limites en degrés : [min, max] autour de x, y, z, pour le côté GAUCHE ou le centre.
// L'ordre d'Euler est donné parce qu'il change le sens des trois angles.
const J = (label, x, y, z, order = 'XYZ') => ({ label, order, x, y, z });
const finger = (n) => ({
  Proximal: J(`${n} – base`, [0, 0], [-22, 22], [-95, 30], 'YZX'),
  Intermediate: J(`${n} – milieu`, [0, 0], [0, 0], [-115, 0]),
  Distal: J(`${n} – bout`, [0, 0], [0, 0], [-80, 10]),
});
export const JOINTS = {
  hips: J('Bassin', [-180, 180], [-180, 180], [-180, 180], 'YXZ'),
  spine: J('Lombaires', [-20, 35], [-20, 20], [-20, 20], 'YXZ'),
  chest: J('Thorax', [-20, 35], [-20, 20], [-20, 20], 'YXZ'),
  upperChest: J('Haut du thorax', [-20, 35], [-20, 20], [-20, 20], 'YXZ'),
  neck: J('Cou', [-35, 35], [-45, 45], [-25, 25], 'YXZ'),
  head: J('Tête', [-35, 35], [-45, 45], [-25, 25], 'YXZ'),
  jaw: J('Mâchoire', [0, 30], [-6, 6], [0, 0]),
  leftEye: J('Œil', [-25, 25], [-35, 35], [0, 0], 'YXZ'),
  leftUpperLid: J('Paupière haute', [-10, 62], [0, 0], [0, 0]),
  leftLowerLid: J('Paupière basse', [-25, 5], [0, 0], [0, 0]),
  leftBrow: J('Sourcil', [0, 0], [0, 0], [-35, 35]),
  leftMouthCorner: J('Coin de la bouche', [0, 0], [0, 0], [0, 0]),
  leftShoulder: J('Clavicule', [0, 0], [-25, 20], [-10, 35], 'ZYX'),
  leftUpperArm: J('Épaule', [-180, 180], [-140, 70], [-110, 100], 'ZYX'),
  leftLowerArm: J('Coude', [-115, 115], [-152, 0], [0, 0], 'YZX'),
  leftHand: J('Poignet', [-20, 20], [-32, 32], [-85, 80], 'YZX'),
  leftThumbMetacarpal: J('Pouce – base', [-25, 70], [-35, 50], [-20, 20]),
  leftThumbProximal: J('Pouce – milieu', [0, 0], [-15, 65], [0, 0]),
  leftThumbDistal: J('Pouce – bout', [0, 0], [-25, 85], [0, 0]),
  leftUpperLeg: J('Hanche', [-140, 50], [-60, 70], [-40, 90], 'YXZ'),
  leftLowerLeg: J('Genou', [0, 158], [0, 0], [0, 0]),
  leftFoot: J('Cheville', [-45, 65], [-35, 35], [-30, 30], 'YXZ'),
  leftToes: J('Avant du pied (tous les orteils)', [-75, 40], [0, 0], [0, 0]),
};
export const FINGERS = { Index: 'Index', Middle: 'Majeur', Ring: 'Annulaire', Little: 'Auriculaire' };
for (const [en, fr] of Object.entries(FINGERS))
  for (const [seg, j] of Object.entries(finger(fr))) JOINTS[`left${en}${seg}`] = j;

// Orteils, du gros au petit. Le gros a deux phalanges, les autres trois. `Toes` plie tout l'avant du pied.
export const TOES = { Toe1: 'Gros orteil', Toe2: '2e orteil', Toe3: '3e orteil', Toe4: '4e orteil', Toe5: 'Petit orteil' };
export const toeSegments = (t) => (t === 'Toe1' ? ['Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']);
for (const [t, fr] of Object.entries(TOES)) {
  JOINTS[`left${t}Proximal`] = J(`${fr} – base`, [-60, 40], [-12, 12], [0, 0], 'YXZ');
  if (t !== 'Toe1') JOINTS[`left${t}Intermediate`] = J(`${fr} – milieu`, [0, 65], [0, 0], [0, 0]);
  JOINTS[`left${t}Distal`] = J(`${fr} – bout`, [-10, t === 'Toe1' ? 70 : 60], [0, 0], [0, 0]);
}

/** Limites d'un os, droite comprise (miroir). null pour un os non animable à la main. */
export function jointOf(name) {
  if (!name.startsWith('right')) return JOINTS[name] ?? null;
  const j = JOINTS['left' + name.slice(5)];
  const flip = ([a, b]) => [-b || 0, -a || 0];
  return j ? { ...j, y: flip(j.y), z: flip(j.z) } : null;
}

// Correspondance avec Mixamo, pour reprendre ses animations.
export const MIXAMO = (() => {
  const m = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', upperChest: 'Spine2', neck: 'Neck', head: 'Head' };
  for (const [s, S] of [['left', 'Left'], ['right', 'Right']]) {
    Object.assign(m, {
      [s + 'Shoulder']: S + 'Shoulder', [s + 'UpperArm']: S + 'Arm', [s + 'LowerArm']: S + 'ForeArm', [s + 'Hand']: S + 'Hand',
      [s + 'UpperLeg']: S + 'UpLeg', [s + 'LowerLeg']: S + 'Leg', [s + 'Foot']: S + 'Foot', [s + 'Toes']: S + 'ToeBase',
      [s + 'ThumbMetacarpal']: S + 'HandThumb1', [s + 'ThumbProximal']: S + 'HandThumb2', [s + 'ThumbDistal']: S + 'HandThumb3',
    });
    for (const [a, b] of [['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Little', 'Pinky']])
      ['Proximal', 'Intermediate', 'Distal'].forEach((p, i) => { m[s + a + p] = `${S}Hand${b}${i + 1}`; });
  }
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, 'mixamorig:' + v]));
})();

/** Positions absolues des os (pose en T) : { nom: { parent, p:[x,y,z], tip:[x,y,z] } } */
export function layout(morph) {
  const m = fullMorph(morph), b = {};
  const add = (name, parent, p, tip) => { b[name] = { parent, p, tip }; };
  const ankle = 0.085 * m.feet, knee = ankle + 0.415 * m.legs, hipJ = knee + 0.42 * m.legs;
  const hy = hipJ + 0.04, t = m.torso, h = m.head;
  const y = { spine: hy + 0.10 * t, chest: hy + 0.21 * t, upper: hy + 0.33 * t, clav: hy + 0.455 * t, neck: hy + 0.50 * t };
  const headY = y.neck + 0.075;
  add('hips', null, [0, hy, 0], [0, y.spine, 0]);
  add('spine', 'hips', [0, y.spine, -0.005], [0, y.chest, -0.01]);
  add('chest', 'spine', [0, y.chest, -0.01], [0, y.upper, -0.015]);
  add('upperChest', 'chest', [0, y.upper, -0.015], [0, y.neck, -0.01]);
  add('neck', 'upperChest', [0, y.neck, -0.01], [0, headY, 0.005]);
  add('head', 'neck', [0, headY, 0.005], [0, headY + 0.215 * h, 0.005]);
  const H = (x, yy, z) => [x * h, headY + yy * h, 0.005 + z * h];
  add('jaw', 'head', H(0, 0.028, 0.02), H(0, -0.018, 0.088));

  const sh = 0.175 * m.shoulders, ua = 0.27 * m.arms, la = 0.25 * m.arms, hs = m.hands;
  const wr = sh + ua + la, armY = y.clav + 0.005;
  const leg = 0.09 * m.hips, fs = m.feet;
  add('leftShoulder', 'upperChest', [0.025, y.clav, 0.005], [sh, armY, -0.01]);
  add('leftUpperArm', 'leftShoulder', [sh, armY, -0.01], [sh + ua, armY, -0.01]);
  add('leftUpperArmTwist', 'leftUpperArm', [sh + ua * 0.02, armY, -0.01], [sh + ua * 0.5, armY, -0.01]);
  add('leftLowerArm', 'leftUpperArm', [sh + ua, armY, -0.01], [wr, armY, -0.01]);
  add('leftLowerArmTwist', 'leftLowerArm', [sh + ua + la * 0.02, armY, -0.01], [sh + ua + la * 0.5, armY, -0.01]);
  const W = (x, yy, z) => [wr + x * hs, armY + yy * hs, -0.01 + z * hs];
  add('leftHand', 'leftLowerArm', W(0, 0, 0), W(0.088, 0, 0));
  const chain = (names, pts) => names.forEach((n, i) => add(n, i ? names[i - 1] : 'leftHand', W(...pts[i]), W(...pts[i + 1])));
  chain(['leftThumbMetacarpal', 'leftThumbProximal', 'leftThumbDistal'],
    [[0.02, -0.008, 0.02], [0.05, -0.016, 0.047], [0.078, -0.02, 0.064], [0.103, -0.022, 0.074]]);
  for (const [n, z, x, l] of [
    ['Index', 0.030, 0.090, [0.042, 0.026, 0.021]], ['Middle', 0.010, 0.093, [0.046, 0.030, 0.022]],
    ['Ring', -0.010, 0.089, [0.042, 0.028, 0.021]], ['Little', -0.029, 0.082, [0.033, 0.021, 0.018]]]) {
    const pts = [[x, 0, z]];
    for (const d of l) pts.push([pts.at(-1)[0] + d, 0, z]);
    chain(['Proximal', 'Intermediate', 'Distal'].map((s) => `left${n}${s}`), pts);
  }
  add('leftUpperLeg', 'hips', [leg, hipJ, 0], [leg, knee, 0]);
  add('leftLowerLeg', 'leftUpperLeg', [leg, knee, 0], [leg, ankle, 0]);
  add('leftFoot', 'leftLowerLeg', [leg, ankle, 0], [leg, 0.022 * fs, 0.125 * fs]);
  add('leftToes', 'leftFoot', [leg, 0.022 * fs, 0.125 * fs], [leg, 0.018 * fs, 0.195 * fs]);
  // [écart latéral, hauteur, départ, longueurs des phalanges] : le gros orteil est vers l'intérieur.
  for (const [n, x, yy, z, l] of [
    ['Toe1', -0.0265, 0.0145, 0.140, [0.030, 0.026]], ['Toe2', -0.0055, 0.0110, 0.142, [0.024, 0.016, 0.013]],
    ['Toe3', 0.0090, 0.0105, 0.138, [0.022, 0.015, 0.012]], ['Toe4', 0.0225, 0.0100, 0.132, [0.020, 0.013, 0.011]],
    ['Toe5', 0.0350, 0.0095, 0.124, [0.018, 0.011, 0.010]]]) {
    let from = z, par = 'leftToes';
    toeSegments(n).forEach((s, i) => {
      const to = from + l[i];
      add(`left${n}${s}`, par, [leg + x * fs, yy * fs, from * fs], [leg + x * fs, yy * fs, to * fs]);
      par = `left${n}${s}`; from = to;
    });
  }

  add('leftEye', 'head', H(0.034, 0.078, 0.0655), H(0.034, 0.078, 0.0905));
  add('leftUpperLid', 'head', H(0.034, 0.078, 0.0655), H(0.034, 0.098, 0.090));
  add('leftLowerLid', 'head', H(0.034, 0.078, 0.0655), H(0.034, 0.058, 0.090));
  add('leftBrow', 'head', H(0.034, 0.107, 0.092), H(0.056, 0.110, 0.082));
  add('leftMouthCorner', 'head', H(0.020, 0.022, 0.090), H(0.030, 0.022, 0.086));

  for (const [n, d] of Object.entries(b)) {
    if (!n.startsWith('left')) continue;
    const mir = (v) => [-v[0], v[1], v[2]];
    add('right' + n.slice(4), d.parent.replace('left', 'right'), mir(d.p), mir(d.tip));
  }
  // Tout est ramené à la taille demandée, sommet du crâne compris.
  const s = m.height / b.head.tip[1];
  for (const d of Object.values(b)) { d.p = d.p.map((v) => v * s); d.tip = d.tip.map((v) => v * s); }
  return { bones: b, scale: s, morph: m };
}

// Points d'attache : où accrocher tenue, armes et effets. Décalage en mètres (corps de référence).
// `k` : la dimension de morphologie qui agrandit ce décalage. `tip` : placé au bout de l'os.
// N'importe quel os sert aussi d'attache : rig.attach('leftIndexProximal', bague).
export const SOCKETS = {
  socketHeadTop:    { bone: 'head', p: [0, 0.21, 0], k: 'head', use: 'cheveux, chapeau' },
  socketForehead:   { bone: 'head', p: [0, 0.145, -0.003], k: 'head', use: 'bandeau frontal' },
  socketFace:       { bone: 'head', p: [0, 0.06, 0.1], k: 'head', use: 'masque, lunettes' },
  socketNeck:       { bone: 'neck', p: [0, 0.03, 0], k: 'bulk', use: 'écharpe, collier' },
  socketChest:      { bone: 'upperChest', p: [0, 0, 0.11], k: 'bulk', use: 'gilet, emblème' },
  socketBack:       { bone: 'upperChest', p: [0, 0, -0.12], k: 'bulk', use: 'sabre, rouleau' },
  socketCape:       { bone: 'upperChest', p: [0, 0.13, -0.07], k: 'bulk', use: 'cape, manteau' },
  socketBelt:       { bone: 'hips', p: [0, 0.05, 0], k: 'hips', use: 'ceinture, jupe' },
  socketLowerBack:  { bone: 'hips', p: [0, 0.03, -0.11], k: 'bulk', use: 'sacoche' },
  leftSocketGrip:   { bone: 'leftHand', p: [0.088, -0.03, 0], k: 'hands', use: 'arme tenue (axe Z)' },
  leftSocketPalm:   { bone: 'leftHand', p: [0.055, -0.05, 0], k: 'hands', use: 'effet de paume' },
  leftSocketForearm:{ bone: 'leftLowerArm', p: [0.13, 0, 0], k: 'arms', use: 'protège-bras' },
  leftSocketShoulder:{ bone: 'leftUpperArm', p: [0.03, 0.05, 0], k: 'bulk', use: 'épaulière' },
  leftSocketElbow:  { bone: 'leftLowerArm', p: [0, 0, -0.036], k: 'bulk', use: 'coudière' },
  leftSocketWrist:  { bone: 'leftLowerArm', tip: true, use: 'bracelet, manchette' },
  leftSocketHip:    { bone: 'hips', p: [0.15, 0, 0], k: 'hips', use: 'fourreau' },
  leftSocketThigh:  { bone: 'leftUpperLeg', p: [0.085, -0.17, 0], k: 'bulk', use: 'étui' },
  leftSocketShin:   { bone: 'leftLowerLeg', p: [0, -0.18, 0.05], k: 'bulk', use: 'protège-tibia' },
  leftSocketSole:   { bone: 'leftFoot', p: [0, -0.08, 0.05], k: 'feet', use: 'poussière, chakra' },
  leftSocketHeel:   { bone: 'leftFoot', p: [0, -0.05, -0.044], k: 'feet', use: 'talon : botte, coup de talon' },
  leftSocketToeTip: { bone: 'leftToes', tip: true, use: 'bout du pied : coup de pied, pointe de botte' },
};
for (const [f, fr] of Object.entries({ Thumb: 'pouce', Index: 'index', Middle: 'majeur', Ring: 'annulaire', Little: 'auriculaire' }))
  SOCKETS[`leftSocket${f}Tip`] = { bone: `left${f}Distal`, tip: true, use: `bout du doigt (${fr}) : griffe, fil de chakra` };
for (const [t, fr] of Object.entries(TOES))
  SOCKETS[`leftSocket${t}Tip`] = { bone: `left${t}Distal`, tip: true, use: `bout de l'orteil (${fr.toLowerCase()})` };
for (const [n, s] of Object.entries(SOCKETS)) if (n.startsWith('left'))
  SOCKETS['right' + n.slice(4)] = { ...s, bone: s.bone.replace('left', 'right'), ...(s.p && { p: [-s.p[0], s.p[1], s.p[2]] }) };

/** L'os `…Twist` reprend 70 % de la torsion du bras, pour que la peau tourne en douceur au lieu de se pincer. */
export function untwist(bones, name) {
  const q = bones[name].quaternion;
  let a = 2 * Math.atan2(q.x, q.w);
  if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
  bones[name + 'Twist'].quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -a * 0.7);
}

/** Construit la hiérarchie d'os. Ajoute `rig.root` à la scène. */
export function createRig(morph) {
  const L = layout(morph), bones = {}, sockets = {}, rest = {}, tips = {};
  const root = new THREE.Group();
  root.name = 'NinjaRig';
  for (const [name, d] of Object.entries(L.bones)) {
    const bone = new THREE.Bone();
    bone.name = name;
    const j = jointOf(name);
    if (j) bone.rotation.order = j.order;
    rest[name] = new THREE.Vector3(...d.p);
    tips[name] = new THREE.Vector3(...d.tip);
    bones[name] = bone;
  }
  // Séparé de la création : un parent peut être déclaré après son enfant.
  for (const [name, d] of Object.entries(L.bones)) {
    const par = d.parent;
    bones[name].position.copy(rest[name]);
    if (par) bones[name].position.sub(rest[par]);
    (par ? bones[par] : root).add(bones[name]);
  }
  for (const [name, s] of Object.entries(SOCKETS)) {
    const o = new THREE.Object3D();
    o.name = name;
    if (s.tip) o.position.copy(tips[s.bone]).sub(rest[s.bone]);
    else o.position.set(...s.p).multiplyScalar(L.scale * (L.morph[s.k] ?? 1));
    bones[s.bone].add(o);
    sockets[name] = o;
  }
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(Object.values(bones));
  const len = (a, c) => rest[a].distanceTo(rest[c]);
  const dims = {
    upperArm: len('leftUpperArm', 'leftLowerArm'), lowerArm: len('leftLowerArm', 'leftHand'),
    upperLeg: len('leftUpperLeg', 'leftLowerLeg'), lowerLeg: len('leftLowerLeg', 'leftFoot'),
    hipX: rest.leftUpperLeg.x, ankle: rest.leftFoot.y,
    ball: rest.leftToes.clone().sub(rest.leftFoot), heelZ: -0.05 * L.morph.feet * L.scale,
  };
  dims.arm = dims.upperArm + dims.lowerArm;
  dims.leg = dims.upperLeg + dims.lowerLeg;
  return {
    root, bones, sockets, skeleton, rest, tips, dims, scale: L.scale, morph: L.morph,
    /** Accroche un objet 3D à un point d'attache ou à un os. */
    attach(name, object) { (sockets[name] ?? bones[name]).add(object); return object; },
    /** Règle un os en degrés, borné par ses limites articulaires. */
    setJoint(name, x, y, z) {
      const j = jointOf(name), c = (v, [a, b]) => THREE.MathUtils.degToRad(Math.min(b, Math.max(a, v)));
      bones[name].rotation.set(c(x, j.x), c(y, j.y), c(z, j.z), j.order);
      if (/(Upper|Lower)Arm$/.test(name)) untwist(bones, name);
    },
    /** Retour à la pose en T. */
    reset() {
      for (const [n, d] of Object.entries(L.bones)) {
        bones[n].quaternion.identity();
        bones[n].position.copy(rest[n]);
        if (d.parent) bones[n].position.sub(rest[d.parent]);
      }
    },
  };
}
