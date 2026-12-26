// Écrit ninja-rig.glb : squelette, points d'attache, corps, tenue (un maillage par pièce) et toutes les animations.
// Options : node export.mjs [gabarit] [fichier]   ex. node export.mjs Kunoichi kunoichi.glb
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createRig, MORPH_PRESETS } from './rig.js';
import { createCharacter, loadBody } from './body.js';
import { dress } from './kit.js';
import { bakeAll } from './clips.js';

// L'exporteur attend l'API FileReader des navigateurs.
globalThis.FileReader ??= class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
  readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = `data:${b.type};base64,${Buffer.from(r).toString('base64')}`; this.onloadend?.(); }); }
};
/** Ajoute au GLB les images de la tenue (tenue/*.jpg), que l'exporteur ne sait pas écrire hors navigateur. */
function addTextures(glb) {
  const b = Buffer.from(glb), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), parts = [b.subarray(28 + n, 28 + n + b.readUInt32LE(20 + n))]; let size = parts[0].length;
  const pad = (d, c) => Buffer.concat([d, Buffer.alloc((4 - d.length % 4) % 4, c)]);
  j.images ??= []; j.textures ??= []; j.samplers ??= []; j.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 });
  const add = (name) => {
    const d = readFileSync(new URL(`./tenue/${name}.jpg`, import.meta.url)), p = pad(d, 0);
    j.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: d.length }); parts.push(p); size += p.length;
    j.images.push({ name, mimeType: 'image/jpeg', bufferView: j.bufferViews.length - 1 }); j.textures.push({ source: j.images.length - 1, sampler: j.samplers.length - 1 });
    return { index: j.textures.length - 1 };
  };
  const done = {};
  for (const m of j.materials) if (m.name === 'veste' || m.name === 'pantalon') {
    const t = done[m.name] ??= { c: add(m.name + '-couleur'), r: add(m.name + '-orm'), n: add(m.name + '-relief') };
    m.pbrMetallicRoughness = { baseColorTexture: t.c, metallicRoughnessTexture: t.r }; m.normalTexture = t.n; m.occlusionTexture = t.r;
  }
  j.buffers[0].byteLength = size;
  const J = pad(Buffer.from(JSON.stringify(j)), 32), H = Buffer.alloc(20), B = Buffer.alloc(8);
  H.write('glTF'); H.writeUInt32LE(2, 4); H.writeUInt32LE(28 + J.length + size, 8); H.writeUInt32LE(J.length, 12); H.write('JSON', 16); B.writeUInt32LE(size); B.write('BIN\0', 4);
  return Buffer.concat([H, J, B, ...parts]);
}
const [preset = 'Adulte', file = 'ninja-rig.glb'] = process.argv.slice(2);
if (!MORPH_PRESETS[preset]) throw new Error(`Gabarit inconnu : ${preset}. Choix : ${Object.keys(MORPH_PRESETS).join(', ')}`);
await loadBody();
const rig = createRig(MORPH_PRESETS[preset]), body = createCharacter(rig, { split: true }), scene = new THREE.Scene();
rig.root.add(body.group); dress(rig); scene.add(rig.root);
const animations = bakeAll(rig);
rig.root.updateMatrixWorld(true);
rig.root.userData = { evenements: Object.fromEntries(animations.map((a) => [a.name, a.userData])) };
const glb = await addTextures(await new GLTFExporter().parseAsync(scene, { binary: true, animations, onlyVisible: false }));
writeFileSync(file, Buffer.from(glb));
console.log(`${file} : ${(glb.byteLength / 1e6).toFixed(1)} Mo, ${rig.skeleton.bones.length} os, ${animations.length} animations`);
