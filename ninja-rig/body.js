// Corps d'une seule peau et tenue, liés aux mêmes os et adaptés à la morphologie du rig.
import * as THREE from 'three';
import { createRig } from './rig.js';
import { Parts } from './parts.js';

/** Pièces qu'on peut mettre ou retirer. */
export const GARMENTS = { veste: 'Veste', pantalon: 'Pantalon et bandes', sandales: 'Sandales', accessoires: 'Accessoires' };
export const COLORS = { peau: '#e9b48d', sous: '#26272b', tissu: '#211e20', bandes: '#c9b8b0', semelle: '#5a4636', levres: '#a8604c', iris: '#5b3a22', cheveux: '#1b1a1f' };
// maillage -> [pièce de tenue ou null, couleur, couleur du galon]
const LOOK = {
  corps: [null, 'peau'], sous: [null, 'sous'], bandes: ['pantalon', 'bandes'], sandales: ['sandales', 'tissu', 'semelle'],
  veste: ['veste', 'texture'], pantalon: ['pantalon', 'texture'], // tenue modelée à part : ses couleurs sont dans tenue/*.jpg
};

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
let decoded;
/** Matière d'une pièce texturée. Hors navigateur (export), les images sont ajoutées au fichier par export.mjs. */
function cloth(name) {
  const m = new THREE.MeshStandardMaterial({ name });
  if (typeof document === 'undefined') return m;
  // Envers du tissu : noir mat et reculé de 3 cm, il ne se voit que là où une emmanchure ou un pli s'ouvre sur le vide.
  m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide;
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) outgoingLight = vec3(0.006);\ngl_FragDepth = gl_FragCoord.z + (gl_FrontFacing ? 0.0 : (1.0 - gl_FragCoord.z) * 0.03 / (vViewPosition.z + 0.03));\n#include <opaque_fragment>'); };
  const L = new THREE.TextureLoader(), tex = (k, srgb) => { const t = L.load(new URL(`./tenue/${name}-${k}.jpg`, import.meta.url).href); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  m.map = tex('couleur', true); m.normalMap = tex('relief'); m.roughnessMap = m.metalnessMap = tex('orm'); m.metalness = 1;
  return m;
}
async function load() {
  if (decoded) return decoded;
  const [{ BONES, DATA }, { OUTFIT, HIDE }] = await Promise.all([import('./body-data.js'), import('./outfit-data.js')]);
  decoded = { bones: BONES, meshes: {} };
  for (const [k, d] of Object.entries(DATA)) decoded.meshes[k] = {
    n: d.n, nor: new Int8Array(bytes(d.nor).buffer), pos: new Int16Array(bytes(d.pos).buffer), ji: bytes(d.ji), jw: bytes(d.jw), idx: new Uint16Array(bytes(d.idx).buffer), mask: bytes(d.mask), part: bytes(d.part),
  };
  for (const [k, h] of Object.entries(HIDE)) bytes(h).forEach((v, t) => { decoded.meshes[k].mask[t] |= v; });
  for (const [k, d] of Object.entries(OUTFIT)) {
    const idx = new Uint16Array(bytes(d.idx).buffer), none = new Uint8Array(idx.length / 3);
    decoded.meshes[k] = { n: d.n, pos: new Int16Array(bytes(d.pos).buffer), nor: new Int8Array(bytes(d.nor).buffer), uv: new Uint16Array(bytes(d.uv).buffer), ji: bytes(d.ji), jw: bytes(d.jw), idx, mask: none, part: none, material: cloth(k) };
  }
  return decoded;
}
/** À attendre une fois avant createCharacter. */
export const loadBody = load;

/** Étirement [x, y, z] de chaque os par rapport au corps de référence : longueur le long de l'os, carrure en travers. */
function stretch(m) {
  const bk = m.bulk, tk = Math.sqrt(bk), be = m.belly, H = m.head / 1.1, hs = m.hands / 1.05, th = hs * (0.7 + 0.3 * tk), t = m.torso, sh = m.shoulders;
  const waist = 0.35 * m.hips + 0.35 * tk + 0.3 * be, top = 0.6 * sh + 0.4 * tk, low = (bk + tk) / 2;
  return (n) => {
    const b = n.replace(/^(left|right)/, '');
    if (n === 'hips') return [0.5 * m.hips * (1 + tk), 1, (tk + be) / 2];
    if (n === 'spine') return [waist, t, (tk + 2 * be) / 3];
    if (n === 'chest') return [(top + waist) / 2, t, (tk + be) / 2];
    if (n === 'upperChest') return [top, t, tk];
    if (n === 'neck') return [tk, 1, tk];
    if (b === 'Shoulder') return [sh, tk, tk];
    if (/^UpperArm/.test(b)) return [m.arms, bk, bk];
    if (/^LowerArm/.test(b)) return [m.arms, low, low];
    if (/^(Hand|Thumb|Index|Middle|Ring|Little)/.test(b)) return [hs, th, hs];
    if (/Leg$/.test(b)) return [bk, m.legs, bk];
    if (/^(Foot|Toe)/.test(b)) return [m.feet, m.feet, m.feet];
    return [H, H, H];
  };
}

function face(rig, colors) {
  const S = rig.scale * rig.morph.head, g = new Parts(rig), hd = rig.rest.head.toArray(), h = (x, y, z) => [hd[0] + x * S, hd[1] + y * S, hd[2] + z * S];
  const rows = (l) => l.map(([t, a, b]) => [t, a * S, b * S]);
  g.ball('head', [0, 0, 0], 0.034 * S, '#4a1018', [0.85, 0.75, 1]);
  { const l = g.list.at(-1), c = h(0, 0.012, 0.038); l.P = l.P.map((v, i) => v + c[i % 3]); }
  g.ball('jaw', [0, 0, 0], 0.030 * S, '#4a1018', [0.85, 0.75, 1]);
  { const l = g.list.at(-1), c = h(0, 0.004, 0.040); l.P = l.P.map((v, i) => v + c[i % 3]); }
  for (const [bone, y] of [['head', 0.0252], ['jaw', 0.0226]]) {
    g.tube(bone, h(-0.027, y, 0.0885), h(0.027, y, 0.0885), rows([[0, 0.0008, 0.001], [0.3, 0.0016, 0.0016], [0.5, 0.0014, 0.0018], [0.7, 0.0016, 0.0016], [1, 0.0008, 0.001]]), colors.levres, [0, 0, 1], 8);
    const l = g.list.at(-1), k = 0.027 * S;
    for (let i = 0; i < l.P.length; i += 3) l.P[i + 2] -= Math.min(1.2, (l.P[i] / k) ** 2) * 0.0145 * S;
    g.weights((x) => { const w = Math.min(1, (x / k) ** 2); return [x > 0 ? 'leftMouthCorner' : 'rightMouthCorner', w * 0.8, bone, 1 - w * 0.8]; });
  }
  for (const s of ['left', 'right']) {
    const k = s === 'left' ? 1 : -1, e = rig.rest[s + 'Eye'].toArray(), u = S;
    const cap = (r, a, c) => g.ball(s + 'Eye', e, r * u, c, undefined, a, Math.PI / 2);
    g.ball(s + 'Eye', e, 0.0195 * u, '#fbfaf7');
    cap(0.0198, 0.66, colors.iris);
    cap(0.0200, 0.34, '#0d0b0c');
    g.ball(s + 'UpperLid', [0, 0, 0], 0.0216 * u, colors.peau, undefined, Math.PI * 0.43, -0.13);
    g.ball(s + 'LowerLid', [0, 0, 0], 0.0212 * u, colors.peau, undefined, Math.PI * 0.30, Math.PI + 0.1);
    for (const l of g.list.slice(-2)) for (let i = 0; i < l.P.length; i += 3) { l.P[i] += e[0]; l.P[i + 1] += e[1]; l.P[i + 2] += e[2]; }
    g.tube(s + 'Brow', h(k * 0.013, 0.107, 0.0985), h(k * 0.056, 0.110, 0.080), rows([[0, 0.0050, 0.004], [0.5, 0.0045, 0.004], [1, 0.002, 0.003]]), colors.cheveux, [0, 0, 1], 8);
  }
  const m = g.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  m.name = 'Visage';
  return m;
}

/**
 * Construit le personnage sur un rig en pose de repos.
 * `split` découpe d'avance la peau par zone cachée (corps_sous_veste…), pour les moteurs qui ne changent pas les triangles en jeu.
 * Renvoie { group, wear(état), dispose() } ; `wear({ veste: false })` retire une pièce et montre ce qu'elle cachait.
 */
export function createCharacter(rig, { colors: over = {}, worn = {}, split = false } = {}) {
  if (!decoded) throw new Error('Appeler « await loadBody() » avant createCharacter().');
  const colors = { ...COLORS, ...over }, ref = createRig(), group = new THREE.Group(), list = [], k = rig.scale / ref.scale, fs = stretch(rig.morph);
  group.name = 'Personnage';
  const bones = decoded.bones.map((n) => ({ to: rig.skeleton.bones.findIndex((b) => b.name === n), a: ref.rest[n].toArray(), b: rig.rest[n].toArray(), s: fs(n).map((v) => v * k) }));
  const Q = ref.scale / 16000;
  rig.root.updateMatrixWorld(true);
  const state = { ...Object.fromEntries(Object.keys(GARMENTS).map((g) => [g, true])), ...worn };
  for (const [name, d] of Object.entries(decoded.meshes)) {
    const P = new Float32Array(d.n * 3), W = new Float32Array(d.n * 4), J = new Uint16Array(d.n * 4);
    for (let i = 0; i < d.n; i++) for (let q = 0; q < 4; q++) {
      const w = d.jw[i * 4 + q] / 255, b = bones[d.ji[i * 4 + q]];
      W[i * 4 + q] = w; J[i * 4 + q] = w ? b.to : 0;
      if (w) for (let j = 0; j < 3; j++) P[i * 3 + j] += w * (b.b[j] + (d.pos[i * 3 + j] * Q - b.a[j]) * b.s[j]);
    }
    const base = new THREE.BufferGeometry();
    base.setAttribute('position', new THREE.BufferAttribute(P, 3));
    base.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); base.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    base.setIndex(new THREE.BufferAttribute(d.idx, 1)); 
    if (d.uv) base.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2, true));
    if (d.nor.length) {
      // Normales fournies : étirées à l'inverse du corps.
      const N = new Float32Array(d.n * 3);
      for (let i = 0; i < d.n; i++) {
        const v = [0, 0, 0];
        for (let q = 0; q < 4; q++) { const w = d.jw[i * 4 + q]; if (w) for (let j = 0; j < 3; j++) v[j] += w * d.nor[i * 3 + j] / bones[d.ji[i * 4 + q]].s[j]; }
        const l = Math.hypot(...v) || 1; for (let j = 0; j < 3; j++) N[i * 3 + j] = v[j] / l;
      }
      base.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    } else base.computeVertexNormals();
    const [garment, color, trim] = LOOK[name];
    const zones = split ? [...new Set(d.mask)].sort() : [null];
    for (const zone of zones) [color, trim].forEach((c, part) => {
      if (!c || !d.part.some((p, t) => p === part && (zone === null || d.mask[t] === zone))) return;
      const under = Object.keys(GARMENTS).filter((_, i) => zone & (1 << i));
      const g = new THREE.BufferGeometry(); for (const a in base.attributes) g.setAttribute(a, base.attributes[a]);
      const m = new THREE.SkinnedMesh(g, d.material ?? new THREE.MeshStandardMaterial({ color: colors[c], roughness: name === 'corps' ? 0.6 : 0.85, side: THREE.DoubleSide, shadowSide: THREE.FrontSide }));
      m.name = name + (part ? '_galon' : '') + (under.length ? '_sous_' + under.join('_') : '');
      if (split) m.userData = { piece: garment ?? 'corps', cacheSous: under };
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = name !== 'corps'; // l'ombre portée marquerait durement le visage
      m.bind(rig.skeleton, rig.root.matrixWorld);
      group.add(m); list.push({ m, d, part, garment, zone });
    });
  }
  const f = face(rig, colors); f.castShadow = true; group.add(f);
  const wear = (change = {}) => {
    Object.assign(state, change);
    const on = Object.keys(GARMENTS).reduce((s, g, i) => s | (state[g] ? 1 << i : 0), 0);
    for (const { m, d, part, garment, zone } of list) {
      m.visible = !garment || state[garment];
      const I = [];
      for (let t = 0; t < d.part.length; t++) if (d.part[t] === part && (zone === null ? !(d.mask[t] & on) : d.mask[t] === zone)) I.push(d.idx[t * 3], d.idx[t * 3 + 1], d.idx[t * 3 + 2]);
      m.geometry.setIndex(I);
    }
    return state;
  };
  wear();
  return { group, state, wear, dispose() { group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (!o.material.map) o.material.dispose(); } }); } };
}
