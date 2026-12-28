// Pose = où vont les mains, les pieds et le buste ; l'IK en déduit les rotations d'os.
// Utilisable à la cuisson des animations comme en jeu (pied sur une pente, main sur une cible).
import * as THREE from 'three';
import { jointOf, FINGERS, TOES, toeSegments, untwist } from './rig.js';
import { FACES, fingers, HAND } from './hands.js';

const V = (a) => new THREE.Vector3(...a);
const D = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
const mirQ = (q) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);
const mirV = (v) => new THREE.Vector3(-v.x, v.y, v.z);
const eul = (e, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(D(e[0]), D(e[1]), D(e[2]), order));
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

/** Orientation d'une main gauche : f = direction des doigts, p = vers où regarde la paume. */
export function handQuat(f, p) {
  const x = V(f).normalize(), y = V(p).negate();
  y.addScaledVector(x, -y.dot(x)).normalize();
  return basis(x, y, new THREE.Vector3().crossVectors(x, y));
}

/** IK à deux os. Renvoie le milieu (coude/genou), l'extrémité atteinte et l'angle de pliure. */
export function twoBone(P, T, pole, a, b) {
  const dir = T.clone().sub(P), want = dir.length();
  const d = clamp(want, Math.abs(a - b) + 1e-3, (a + b) * 0.9985);
  dir.normalize();
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (side.lengthSq() < 1e-8) side.set(0, 0, 1).addScaledVector(dir, -dir.z);
  side.normalize();
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const mid = P.clone().addScaledVector(dir, c * a).addScaledVector(side, Math.sqrt(1 - c * c) * a);
  const end = P.clone().addScaledVector(dir, d);
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  return { mid, end, bend, side, miss: want - d };
}

// ---- Pose <-> vecteur de nombres (pour l'interpolation) ----
// Unités : bras et jambes = 1. Côtés en [vers l'extérieur, haut, avant], donc identiques à gauche et à droite.
export const BASE = {
  body: [0, 0, 0],        // rotation de tout le corps autour du bassin (saltos, chute)
  hip: [0, -0.01, 0],     // déplacement du bassin
  hipRot: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0],
  L: { at: [0.42, -0.93, 0.08], f: [0.05, -1, 0.1], p: [-1, 0, 0], elbow: [0.4, 0, -1], hand: 'repos' },
  R: { at: [0.42, -0.93, 0.08], f: [0.05, -1, 0.1], p: [-1, 0, 0], elbow: [0.4, 0, -1], hand: 'repos' },
  fL: { at: [0.02, 0, 0], yaw: 8, pitch: 0, knee: 0 },
  fR: { at: [0.02, 0, 0], yaw: 8, pitch: 0, knee: 0 },
  face: 'neutre',
};
export function pose(base, over = {}) {
  const o = { ...base, ...over };
  for (const k of ['L', 'R', 'fL', 'fR']) o[k] = { ...base[k], ...over[k] };
  return o;
}
export function flatten(p) {
  const v = [...p.body, ...p.hip, ...p.hipRot, ...p.spine, ...p.head];
  for (const s of ['L', 'R']) {
    const h = p[s], q = handQuat(h.f, h.p), g = typeof h.hand === 'string' ? HAND[h.hand] : h.hand;
    v.push(...h.at, ...V(h.elbow).normalize().toArray(), q.x, q.y, q.z, q.w, ...fingers(g));
  }
  for (const s of ['fL', 'fR']) {
    const f = p[s];
    // `air` : hauteur du pied comptée par rapport au bassin plutôt qu'au sol.
    v.push(f.at[0], f.at[1] + (p.air ? p.hip[1] : 0), f.at[2] + (p.air ? p.hip[2] : 0), f.yaw, f.pitch, f.knee);
  }
  v.push(...(typeof p.face === 'string' ? FACES[p.face] : p.face));
  return v;
}
export const QUAT_AT = [15 + 6, 15 + 30 + 6]; // position des deux quaternions de main dans le vecteur

/** Applique un vecteur de pose au squelette. Renvoie les écarts (cibles hors de portée, poignets bornés). */
export function solve(rig, v) {
  const { bones: B, dims: d, rest } = rig, S = rig.scale, issues = [];
  let i = 0;
  const take = (n) => v.slice(i, (i += n));
  const body = eul(take(3)), hip = take(3), hipRot = take(3), sp = take(3), hd = take(3);
  const third = (e, k) => e.map((x) => x * k);
  const hipPos = new THREE.Vector3(hip[0] * d.leg, rest.hips.y + hip[1] * d.leg, hip[2] * d.leg);

  // On résout le corps droit, puis `body` fait tourner l'ensemble autour du bassin.
  B.hips.position.copy(hipPos);
  B.hips.quaternion.copy(eul(hipRot));
  for (const n of ['spine', 'chest', 'upperChest']) B[n].quaternion.copy(eul(third(sp, 1 / 3)));
  B.neck.quaternion.copy(eul(third(hd, 0.4)));
  B.head.quaternion.copy(eul(third(hd, 0.6)));
  // Position monde sans passer par `root`, qui peut être placé n'importe où dans la scène.
  const world = (name) => {
    const chain = [], p = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let o = B[name]; o?.isBone; o = o.parent) chain.unshift(o);
    for (const o of chain) { p.add(o.position.clone().applyQuaternion(q)); q.multiply(o.quaternion); }
    return { p, q };
  };
  const uc = world('upperChest');
  const mid = rest.leftUpperArm.clone().setX(0).sub(rest.upperChest).applyQuaternion(uc.q).add(uc.p);

  ['left', 'right'].forEach((side) => {
    const mv = side === 'right' ? mirV : (x) => x.clone(), mq = side === 'right' ? mirQ : (x) => x.clone();
    const at = take(3), elbow = V(take(3)), hq = new THREE.Quaternion(...take(4)).normalize(), fg = take(20);
    const set = (n, q) => B[side + n].quaternion.copy(mq(q));
    const T = V(at).multiplyScalar(d.arm).add(mv(mid));
    // La clavicule accompagne le bras.
    const sh0 = mv(mid.clone().add(rest[side + 'UpperArm'].clone().setY(0).setZ(0).applyQuaternion(uc.q)));
    const rel = T.clone().sub(sh0).divideScalar(d.arm).applyQuaternion(mq(uc.q).invert());
    const clav = eul([0, -clamp(rel.z, -0.8, 1) * 18, clamp(rel.y + 0.25, -0.2, 1.2) * 24], 'ZYX');
    set('Shoulder', clav);
    const ua = world(side + 'UpperArm'), P = mv(ua.p), parentQ = mq(world(side + 'Shoulder').q);
    const k = twoBone(P, T, elbow, d.upperArm, d.lowerArm);
    const X = k.mid.clone().sub(P).normalize();
    const Z = k.side.clone().negate(); Z.addScaledVector(X, -Z.dot(X)).normalize();
    const qU = basis(X, new THREE.Vector3().crossVectors(Z, X), Z);
    set('UpperArm', parentQ.invert().multiply(qU));
    untwist(B, side + 'UpperArm');
    const flex = Math.min(k.bend, D(152)), qF = qU.clone().multiply(new THREE.Quaternion().setFromAxisAngle(AY, -flex));
    // Pronation dans l'avant-bras, le reste dans le poignet.
    const hl = qF.clone().invert().multiply(hq);
    let tw = 2 * Math.atan2(hl.x, hl.w);
    if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
    tw = clamp(tw, D(-115), D(115));
    const qT = new THREE.Quaternion().setFromAxisAngle(AX, tw);
    set('LowerArm', new THREE.Quaternion().setFromAxisAngle(AY, -flex).multiply(qT));
    untwist(B, side + 'LowerArm');
    const w = new THREE.Euler().setFromQuaternion(qT.invert().multiply(hl), 'YZX'), j = jointOf('leftHand');
    const c = (a, [lo, hi]) => clamp(a, D(lo), D(hi));
    const wc = new THREE.Euler(c(w.x, j.x), c(w.y, j.y), c(w.z, j.z), 'YZX');
    const off = THREE.MathUtils.radToDeg(Math.max(Math.abs(w.x - wc.x), Math.abs(w.y - wc.y), Math.abs(w.z - wc.z)));
    if (off > 1) issues.push({ what: side + 'Hand', deg: Math.round(off) });
    set('Hand', new THREE.Quaternion().setFromEuler(wc));
    applyFingers(rig, side, fg);
  });

  ['left', 'right'].forEach((side) => {
    const mv = side === 'right' ? mirV : (x) => x.clone(), mq = side === 'right' ? mirQ : (x) => x.clone();
    const [x, y, z, yaw, pitch, knee] = take(6);
    const set = (n, q) => B[side + n].quaternion.copy(mq(q));
    const qy = eul([0, yaw, 0]), q = eul([pitch, yaw, 0]);
    // Talon levé : pivot sur l'avant du pied. Pointe levée : pivot sur le talon.
    const flat = new THREE.Vector3(d.hipX + x * d.leg, d.ankle + y * d.leg, z * d.leg);
    // En l'air, le pivot glisse de l'un à l'autre : un saut donnerait un à-coup au genou.
    const band = 14 * clamp(y / 0.02, 0, 1), k0 = band > 0.01 ? clamp((pitch + band) / (2 * band), 0, 1) : +(pitch > 0);
    const piv = new THREE.Vector3(0, -d.ankle, d.heelZ).lerp(d.ball, k0 * k0 * (3 - 2 * k0));
    const T = flat.add(piv.clone().applyQuaternion(qy)).sub(piv.clone().applyQuaternion(q));
    const P = mv(world(side + 'UpperLeg').p), hq = mq(world('hips').q);
    const hipYaw = new THREE.Euler().setFromQuaternion(hq, 'YXZ').y;
    // Le genou vise entre l'axe du bassin et celui du pied.
    const a = hipYaw * 0.35 + D(yaw) * 0.65 + D(knee), pole = new THREE.Vector3(Math.sin(a), 0.25, Math.cos(a));
    const k = twoBone(P, T, pole, d.upperLeg, d.lowerLeg);
    if (k.miss > 0.012 * S) issues.push({ what: side + 'Foot', cm: Math.round(k.miss * 100) });
    const Y = P.clone().sub(k.mid).normalize();
    const Z = k.side.clone(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const qU = basis(new THREE.Vector3().crossVectors(Y, Z), Y, Z);
    set('UpperLeg', hq.invert().multiply(qU));
    const kn = new THREE.Quaternion().setFromAxisAngle(AX, k.bend);
    set('LowerLeg', kn);
    const f = new THREE.Euler().setFromQuaternion(qU.multiply(kn).invert().multiply(q), 'YXZ'), j = jointOf('leftFoot');
    const c = (r, [lo, hi]) => clamp(r, D(lo), D(hi));
    set('Foot', new THREE.Quaternion().setFromEuler(new THREE.Euler(c(f.x, j.x), c(f.y, j.y), c(f.z, j.z), 'YXZ')));
    // Les orteils restent à plat tant que le pied touche le sol.
    const ground = clamp(1 - y / 0.06, 0, 1);
    set('Toes', eul([-clamp(pitch, 0, 70) * ground, 0, 0]));
    // En l'air, ils se replient un peu.
    applyToes(rig, side, [16 * (1 - ground), 0]);
  });
  B.hips.quaternion.premultiply(body);
  applyFace(rig, take(5));
  return issues;
}

/** 20 angles : pouce [opposition, base, milieu, bout] puis, par doigt, [base, milieu, bout, écart]. */
export function applyFingers(rig, side, a) {
  const s = side === 'right' ? -1 : 1;
  const set = (n, x, y, z) => rig.bones[side + n].quaternion.copy(eul([x, y * s, z * s], jointOf('left' + n).order));
  set('ThumbMetacarpal', a[0], a[1], 0); set('ThumbProximal', 0, a[2], 0); set('ThumbDistal', 0, a[3], 0);
  Object.keys(FINGERS).forEach((n, k) => {
    const [p, m, d, sp] = a.slice(4 + k * 4, 8 + k * 4);
    set(n + 'Proximal', 0, sp, -p); set(n + 'Intermediate', 0, 0, -m); set(n + 'Distal', 0, 0, -d);
  });
}

/** Orteils : pliure en degrés (négatif = relevés) et écart. Chaque phalange se règle aussi avec rig.setJoint. */
export function applyToes(rig, side, [curl, spread]) {
  Object.keys(TOES).forEach((t, k) => toeSegments(t).forEach((s) => {
    const n = side + t + s, base = s === 'Proximal', c = base ? curl * 0.6 : Math.max(0, curl);
    rig.setJoint(n, c, base ? (k - 1.5) * spread * (side === 'right' ? -1 : 1) : 0, 0);
  }));
}

/** Visage : [hauteur sourcils, angle sourcils, paupières 0-1, mâchoire 0-1, coins de bouche]. */
export function applyFace(rig, [by, ba, lid, jaw, corner]) {
  const { bones: B, rest } = rig, u = rig.scale * rig.morph.head;
  B.jaw.quaternion.copy(eul([jaw * 26, 0, 0]));
  for (const [side, s] of [['left', 1], ['right', -1]]) {
    const at = (n) => B[side + n].position.copy(rest[side + n]).sub(rest.head);
    at('Brow').y += by * 0.009 * u;
    B[side + 'Brow'].quaternion.copy(eul([0, 0, ba * 26 * s]));
    B[side + 'UpperLid'].quaternion.copy(eul([lid * 60, 0, 0]));
    B[side + 'LowerLid'].quaternion.copy(eul([-lid * 14, 0, 0]));
    const m = at('MouthCorner');
    m.y += (corner * 0.011 - jaw * 0.012) * u;
    m.x += s * (corner > 0 ? corner * 0.009 : 0) * u;
  }
}
