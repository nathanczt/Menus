// Relit ninja-rig.glb avec un chargeur indépendant de l'export et contrôle son contenu.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, SOCKETS } from './rig.js';
import { CLIPS, durationOf, sampler } from './clips.js';
import { solve } from './solver.js';

const b = readFileSync(process.argv[2] ?? 'ninja-rig.glb'), errors = [];
// Textures de la tenue : contrôlées dans le fichier, puis débranchées (Node ne décode pas les images).
const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl));
for (const n of ['veste', 'pantalon']) {
  const m = json.materials.find((x) => x.name === n), T = [m?.pbrMetallicRoughness?.baseColorTexture, m?.pbrMetallicRoughness?.metallicRoughnessTexture, m?.normalTexture];
  for (const t of T) {
    const v = t && json.bufferViews[json.images[json.textures[t.index].source].bufferView], at = 28 + jl + (v?.byteOffset ?? 0);
    if (!v || b.readUInt16BE(at) !== 0xffd8 || b.readUInt16BE(at + v.byteLength - 2) !== 0xffd9) errors.push('texture absente ou abîmée : ' + n);
  }
}
if (b.readUInt32LE(8) !== b.length || json.buffers[0].byteLength !== b.readUInt32LE(20 + jl)) errors.push('longueurs du fichier incohérentes');
for (const m of json.materials) { delete m.normalTexture; delete m.occlusionTexture; delete m.pbrMetallicRoughness?.baseColorTexture; delete m.pbrMetallicRoughness?.metallicRoughnessTexture; }
b.fill(32, 20, 20 + jl); b.write(JSON.stringify(json), 20);
const g = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
const rig = createRig();
for (const n of [...Object.keys(rig.bones), ...Object.keys(SOCKETS)]) if (!g.scene.getObjectByName(n)) errors.push('absent : ' + n);
for (const n of Object.keys(CLIPS)) if (!g.animations.some((a) => a.name === n)) errors.push('animation absente : ' + n);
// Corps et tenue : chaque pièce présente, liée au squelette, sans poids ni sommet invalide.
const skins = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
for (const n of ['corps', 'sous', 'veste', 'pantalon', 'bandes', 'sandales', 'Visage']) if (!skins.some((m) => m.name.startsWith(n))) errors.push('maillage absent : ' + n);
for (const n of ['Bandeau', 'Sacoche', 'Sabre']) if (!g.scene.getObjectByName(n)) errors.push('accessoire absent : ' + n);
for (const m of skins) {
  const { position: p, skinWeight: w } = m.geometry.attributes;
  for (let i = 0; i < p.count; i++) if (![p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite) || Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) > 0.02) { errors.push('sommet invalide : ' + m.name); break; }
}
// L'animation relue doit placer les os au même endroit que le solveur.
const mixer = new THREE.AnimationMixer(g.scene);
for (const n of ['CourseNinja', 'SaltoArriere', 'Signe_Tigre']) {
  const a = mixer.clipAction(g.animations.find((c) => c.name === n)), t = Math.round(durationOf(CLIPS[n]) * 15) / 30;
  a.play(); mixer.setTime(t); solve(rig, sampler(CLIPS[n])(t));
  g.scene.updateMatrixWorld(true); rig.root.updateMatrixWorld(true);
  for (const k of ['head', 'leftHand', 'rightIndexDistal', 'leftFoot']) {
    const d = g.scene.getObjectByName(k).getWorldPosition(new THREE.Vector3()).distanceTo(rig.bones[k].getWorldPosition(new THREE.Vector3()));
    if (d > 0.01) errors.push(`${n} ${k} : écart ${(d * 100).toFixed(1)} cm`);
  }
  a.stop();
}
console.log(errors.length ? errors.join('\n') : `GLB OK : ${g.animations.length} animations, ${Object.keys(rig.bones).length} os, ${Object.keys(SOCKETS).length} attaches, ${skins.length} maillages`);
process.exit(errors.length ? 1 : 0);
