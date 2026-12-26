// Met à la pose du squelette une tenue modelée à part (tenue/source/*.glb), la pèse sur les os
// et note quelles zones du corps elle cache. Écrit outfit-data.js ; avec --textures, extrait aussi tenue/*.webp
// (à convertir ensuite en .jpg : Unity et Unreal n'importent pas le webp).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BONES, DATA } from './body-data.js';
import { outside, PIECES } from './outfit-fit.mjs';

await MeshoptSimplifier.ready;
const here = (p) => new URL(p, import.meta.url), b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const un64 = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
mkdirSync(here('./tenue/'), { recursive: true });

function readGlb(file) {
  const b = readFileSync(here(file)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), at = 28 + n;
  const view = (i) => { const v = j.bufferViews[i], o = at + (v.byteOffset ?? 0); return b.subarray(o, o + v.byteLength); };
  const arr = (i) => { const a = j.accessors[i], T = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType]; return new T(Uint8Array.from(view(a.bufferView)).buffer); };
  const p = j.meshes[0].primitives[0];
  return { P: arr(p.attributes.POSITION), N: arr(p.attributes.NORMAL), UV: arr(p.attributes.TEXCOORD_0), I: Uint32Array.from(arr(p.indices)), images: j.images.map((m) => ({ name: m.name, data: view(m.bufferView) })) };
}

const out = {}, bvhs = {};
for (const [name, { file, fit, triangles }] of Object.entries(PIECES)) {
  if (!existsSync(here(file))) { console.log('absent :', file); continue; }
  const M = readGlb(file), n = M.P.length / 3;
  // Morceaux reliés par la position de leurs sommets : chacun a son propre ajustement.
  const P0 = Array.from(M.P), UV = Array.from(M.UV), at = new Map(), same = [], src = (i) => [P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]];
  for (let i = 0; i < n; i++) { const k = src(i).map((c) => Math.round(c * 2e4)).join(); if (!at.has(k)) at.set(k, i); same.push(at.get(k)); }
  const up = same.slice(), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let t = 0; t < M.I.length; t += 3) { const a = root(M.I[t]); up[root(M.I[t + 1])] = a; up[root(M.I[t + 2])] = root(a); }
  const boxes = new Map(), piece = [];
  for (let i = 0; i < n; i++) { const r = root(i), b = boxes.get(r) ?? boxes.set(r, { min: [9, 9, 9], max: [-9, -9, -9] }).get(r); src(i).forEach((c, j) => { b.min[j] = Math.min(b.min[j], c); b.max[j] = Math.max(b.max[j], c); }); }
  for (const b of boxes.values()) b.fit = fit(b);
  for (let i = 0; i < n; i++) piece.push(boxes.get(root(i)).fit);
  const member = Array.from({ length: n }, (_, i) => piece[i].seed?.(src(i)) ?? 0), zone = new Array(n).fill(0);

  // Jambes : sous l'entrejambe, chaque morceau de tissu d'un seul tenant appartient à une jambe.
  const legs = (i) => piece[i].legs && P0[i * 3 + 1] < piece[i].legs;
  if (piece.some((f) => f.legs)) {
    const up = same.slice(), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, sum = new Map();
    for (let t = 0; t < M.I.length; t += 3) { const v = [M.I[t], M.I[t + 1], M.I[t + 2]]; if (v.every(legs)) { const a = root(v[0]); up[root(v[1])] = a; up[root(v[2])] = root(a); } }
    for (let i = 0; i < n; i++) if (legs(i)) sum.set(root(i), (sum.get(root(i)) ?? 0) + P0[i * 3]);
    for (let i = 0; i < n; i++) if (legs(i)) member[i] = Math.sign(sum.get(root(i)));
  }

  // Sépare les soudures manche / flanc, puis referme chaque trou, anneau par anneau, jusqu'à sa ligne médiane.
  let T = []; const cutAt = new Set();
  for (let t = 0; t < M.I.length; t += 3) {
    const v = [M.I[t], M.I[t + 1], M.I[t + 2]], f = piece[v[0]], c = v.map((q) => member[q]);
    if (f.drop && v.every((q) => f.drop(src(q)))) continue;
    if (f.seed && !(c[0] === c[1] && c[1] === c[2]) && Math.min(...v.map((q) => P0[q * 3 + 1])) < f.split) { v.forEach((q) => cutAt.add(same[q])); continue; }
    T.push(...v);
  }
  if (cutAt.size) {
    const edges = new Set(); for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) edges.add(same[T[t + k]] + '_' + same[T[t + (k + 1) % 3]]);
    const next = new Map(); for (const e of edges) { const [a, b] = e.split('_').map(Number); if (cutAt.has(a) && cutAt.has(b) && !edges.has(b + '_' + a)) (next.get(a) ?? next.set(a, []).get(a)).push(b); }
    let holes = 0;
    const add = (p, uv, f, m, z, o) => { P0.push(...p); UV.push(...uv); piece.push(f); member.push(m); zone.push(z); same.push(o ?? P0.length / 3 - 1); return P0.length / 3 - 1; };
    const fill = (loop, uv, f, cls) => {
      holes++;
      const Y = loop.map((q) => P0[q * 3 + 1]), lo = Math.min(...Y), hi = Math.max(...Y), RINGS = 7, base = P0.length / 3;
      const mid = (y) => { const near = loop.filter((q) => Math.abs(P0[q * 3 + 1] - y) < 0.03), s = [0, 0]; for (const q of near) { s[0] += P0[q * 3]; s[1] += P0[q * 3 + 2]; } return s.map((c) => c / near.length); };
      for (let r = 0; r <= RINGS; r++) for (const q of loop) {
        const p = src(q), k = r / RINGS, y = p[1] + (Math.min(hi - 0.3 * (hi - lo), Math.max(lo + 0.3 * (hi - lo), p[1])) - p[1]) * k, c = mid(p[1]);
        add([p[0] + (c[0] - p[0]) * k, y, p[2] + (c[1] - p[2]) * k], uv, f, r ? cls : member[q], r ? 1 : 0, r ? undefined : same[q]);
      }
      for (let r = 0; r < RINGS; r++) for (let i = 0; i < loop.length; i++) { const j = (i + 1) % loop.length, A = base + r * loop.length, B = A + loop.length; T.push(A + j, A + i, B + i, A + j, B + i, B + j); }
    };
    for (const start of next.keys()) while (next.get(start)?.length) {
      const loop = [start]; let a = start; for (;;) { const b = next.get(a)?.pop(); if (b === undefined || b === start) { if (b === undefined) loop.length = 0; break; } loop.push(b); a = b; }
      if (loop.length < 3) continue;
      const uv = [UV[loop[0] * 2], UV[loop[0] * 2 + 1]], f = piece[loop[0]], turn = loop.findIndex((q, i) => member[q] === 1 && member[loop.at(i - 1)] === 0);
      if (turn < 0 || loop.length < 24) { fill(loop, uv, f, member[loop[0]]); continue; }
      // Bord commun aux deux : la manche, puis le flanc. Un pli tendu sous l'aisselle ferme chacun des deux.
      const L = [...loop.slice(turn), ...loop.slice(0, turn)], last = L.findLastIndex((q) => member[q] === 1), arm = L.slice(0, last + 1).filter((q) => member[q] === 1), side = L.slice(last + 1), s0 = src(arm[0]), s1 = src(arm.at(-1));
      const fold = Array.from({ length: 11 }, (_, i) => add(s1.map((c, j) => c + (s0[j] - c) * (i + 1) / 12), uv, f, 0.5, 1));
      console.log('  aisselle :', arm.length, 'points côté manche,', side.length, 'côté flanc, pli de', Math.hypot(...s0.map((c, j) => c - s1[j])).toFixed(3), 'm à', s0[1].toFixed(2), s1[1].toFixed(2));
      fill([...arm, ...fold], uv, f, 1); fill([...side, arm[0], ...fold.reverse(), arm.at(-1)], uv, f, 0);
    }
    console.log(`  ${holes} trous refermés`);
  }
  // Pièces sans doublure (épaulettes) : on leur ajoute un envers.
  const back = new Map();
  const front = T.length;
  for (let t = 0; t < front; t++) if (t % 3 === 0 && piece[T[t]].both) T.push(...[T[t], T[t + 2], T[t + 1]].map((q) => { if (!back.has(q)) { back.set(q, P0.length / 3); P0.push(...src(q)); UV.push(UV[q * 2], UV[q * 2 + 1]); piece.push(piece[q]); member.push(0); zone.push(0); same.push(P0.length / 3 - 1); } return back.get(q); }));
  const total = P0.length / 3;
  /** Une passe de moyenne sur les voisins, pour des valeurs à k composantes ; `amount(i)` dose l'effet. */
  const smooth = (a, k, amount) => {
    const s = new Float64Array(total * k), c = new Float64Array(total);
    for (let t = 0; t < T.length; t += 3) { const v = [same[T[t]], same[T[t + 1]], same[T[t + 2]]]; for (let q = 0; q < 3; q++) { c[v[q]] += 2; for (let j = 0; j < k; j++) s[v[q] * k + j] += a[v[(q + 1) % 3] * k + j] + a[v[(q + 2) % 3] * k + j]; } }
    for (let i = 0; i < total; i++) { const o = same[i], w = c[o] ? amount(o) : 0; if (w > 0) for (let j = 0; j < k; j++) a[i * k + j] += (s[o * k + j] / c[o] - a[i * k + j]) * w; }
  };
  // Appartenance (torse 0, manche 1) adoucie le long du tissu, pour que la jonction s'étire sans se déchirer.
  const joint = cutAt.size > 0;
  if (joint) { for (const q of cutAt) zone[q] = 1; for (let i = 0; i < total; i++) zone[i] = Math.max(zone[i], zone[same[i]]); for (let k = 0; k < 40; k++) smooth(member, 1, () => 1); for (let k = 0; k < 6; k++) smooth(zone, 1, () => 0.7); }

  // Mise en pose, puis lissage de la jonction.
  const Q = new Float32Array(total * 3), NQ = new Float32Array(total * 3), share = (i) => !joint ? member[i] : Math.min(1, Math.max(0, (member[i] - 0.02) / 0.96));
  const own = (i) => (joint && piece[i].seed ? Math.min(1, 1.5 * zone[i] + 4 * share(i) * (1 - share(i))) : 0);
  for (let i = 0; i < total; i++) {
    const p = src(i), { warp, gap, far } = piece[i], w = share(i), q = warp(p, w), e = 0.002;
    const k = piece[i].push?.(p) ?? 1; Q.set(gap && k ? outside(q, gap, far).map((c, j) => q[j] + (c - q[j]) * k) : q, i * 3); if (i >= n) continue;
    // Normale : transformée par l'inverse transposée de la déformation locale.
    const J = [0, 1, 2].map((a) => { const b = [...p]; b[a] += e; return warp(b, w).map((c, k) => (c - q[k]) / e); });
    NQ.set(new THREE.Vector3().fromArray(M.N, i * 3).applyMatrix3(new THREE.Matrix3().set(...J[0], ...J[1], ...J[2]).invert()).normalize().toArray(), i * 3);
  }
  for (const [q, b] of back) for (let j = 0; j < 3; j++) NQ[b * 3 + j] = -NQ[q * 3 + j];
  if (joint) {
    for (let k = 0; k < 40; k++) smooth(Q, 3, (i) => 0.8 * own(i));
    for (let i = 0; i < total; i++) if (own(i) > 0.05) Q.set(outside([...Q.subarray(i * 3, i * 3 + 3)], piece[i].gap), i * 3);
    const S = Array.from({ length: total }, () => new THREE.Vector3()), v = (i) => new THREE.Vector3().fromArray(Q, i * 3);
    for (let t = 0; t < T.length; t += 3) { const a = v(T[t]), c = v(T[t + 1]).sub(a).cross(v(T[t + 2]).sub(a)); for (let k = 0; k < 3; k++) S[same[T[t + k]]].add(c); }
    for (let i = 0; i < total; i++) { const w = piece[i].both ? 0 : i >= n ? 1 : Math.min(1, own(i) * 3); if (w > 0) NQ.set(new THREE.Vector3().fromArray(NQ, i * 3).lerp(S[same[i]].clone().normalize(), w).normalize().toArray(), i * 3); }
  }
  // Moins de triangles, en gardant coutures de texture et relief.
  const A = new Float32Array(total * 5); for (let i = 0; i < total; i++) A.set([NQ[i * 3], NQ[i * 3 + 1], NQ[i * 3 + 2], UV[i * 2], UV[i * 2 + 1]], i * 5);
  const [I0] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(T), Q, 3, A, 5, [0.4, 0.4, 0.4, 0.6, 0.6], null, Math.min(T.length, triangles * 3), 0.004, []);
  const used = new Map(), I = Array.from(I0, (v) => { if (!used.has(v)) used.set(v, used.size); return used.get(v); }), m = used.size;
  const pos = new Int16Array(m * 3), nor = new Int8Array(m * 3), uv = new Uint16Array(m * 2), ji = new Uint8Array(m * 4), jw = new Uint8Array(m * 4), P = new Float32Array(m * 3);
  for (const [v, i] of used) {
    const q = [...Q.subarray(v * 3, v * 3 + 3)]; P.set(q, i * 3);
    q.forEach((c, k) => { pos[i * 3 + k] = Math.round(c * 16000); nor[i * 3 + k] = Math.round(NQ[v * 3 + k] * 127); });
    for (let k = 0; k < 2; k++) uv[i * 2 + k] = Math.round(Math.min(1, Math.max(0, UV[v * 2 + k])) * 65535);
    let left = 255; piece[v].weights(q, src(v), share(v)).forEach(([b, c], k) => { ji[i * 4 + k] = BONES.indexOf(b); if (k) { jw[i * 4 + k] = Math.round(c * 255); left -= jw[i * 4 + k]; } }); jw[i * 4] = left;
  }
  if (m > 65535) throw new Error(name + ' : trop de sommets');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); bvhs[name] = new MeshBVH(g);
  out[name] = { n: m, pos: b64(pos), nor: b64(nor), uv: b64(uv), ji: b64(ji), jw: b64(jw), idx: b64(Uint16Array.from(I)) };
  if (process.argv.includes('--textures')) for (const im of M.images) writeFileSync(here(`./tenue/${name}-${/Base/.test(im.name) ? 'couleur' : /ORM/.test(im.name) ? 'orm' : 'relief'}.webp`), im.data);
  console.log(name, m, 'sommets', I.length / 3, 'triangles');
}

// Zones cachées : un point du corps est couvert si, en sortant, on rencontre le vêtement ; on garde une marge près des bords.
const hide = {}, ray = new THREE.Ray();
for (const body of ['corps', 'sous', 'bandes']) {
  const d = DATA[body], pos = new Int16Array(un64(d.pos).buffer), idx = new Uint16Array(un64(d.idx).buffer), P = Float32Array.from(pos, (v) => v / 16000);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const N = g.attributes.normal.array, mask = new Uint8Array(idx.length / 3);
  Object.keys(PIECES).forEach((name, bit) => {
    if (!bvhs[name]) return;
    const cov = new Uint8Array(d.n);
    for (let i = 0; i < d.n; i++) {
      ray.direction.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); ray.origin.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).addScaledVector(ray.direction, -0.025);
      const h = bvhs[name].raycastFirst(ray, THREE.DoubleSide); const y = P[i * 3 + 1];
      cov[i] = (h && h.distance < 0.13 && y < 1.41) || (name === 'pantalon' && y > 0.44 && y < 0.93 && Math.abs(P[i * 3]) < 0.22) ? 1 : 0; // cuisses et bassin : toujours couverts ; // le cou reste : on le voit dans l'ouverture du col
    }
    // recule de 2,5 cm depuis tout point découvert
    const bare = []; for (let i = 0; i < d.n; i++) if (!cov[i]) bare.push(i);
    const cell = 0.025, key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`, G = new Map();
    for (const i of bare) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); (G.get(k) ?? G.set(k, []).get(k)).push(i); }
    const deep = (i) => { if (!cov[i]) return false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of G.get(key(P[i * 3] + a * cell, P[i * 3 + 1] + b * cell, P[i * 3 + 2] + c * cell)) ?? []) if (Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]) < cell) return false; return true; };
    const D = Uint8Array.from({ length: d.n }, (_, i) => deep(i)); let c = 0;
    for (let t = 0; t < mask.length; t++) if (D[idx[t * 3]] && D[idx[t * 3 + 1]] && D[idx[t * 3 + 2]]) { mask[t] |= 1 << bit; c++; }
    console.log(`${body} sous ${name} : ${(100 * c / mask.length).toFixed(0)} %`);
  });
  hide[body] = b64(mask);
}
const js = `// Fichier généré par fit-outfit.mjs : ne pas modifier à la main.\nexport const OUTFIT = ${JSON.stringify(out)};\nexport const HIDE = ${JSON.stringify(hide)};\n`;
writeFileSync(here('./outfit-data.js'), js); console.log('outfit-data.js', (js.length / 1e6).toFixed(1), 'Mo');
