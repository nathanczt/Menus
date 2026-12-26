// Écrit ninja-rig.glb : squelette, points d'attache, corps, tenue (un maillage par pièce) et toutes les animations.
// Options : node export.mjs [gabarit] [fichier]   ex. node export.mjs Kunoichi kunoichi.glb
import { writeFileSync } from 'node:fs';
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
const [preset = 'Adulte', file = 'ninja-rig.glb'] = process.argv.slice(2);
if (!MORPH_PRESETS[preset]) throw new Error(`Gabarit inconnu : ${preset}. Choix : ${Object.keys(MORPH_PRESETS).join(', ')}`);
await loadBody();
const rig = createRig(MORPH_PRESETS[preset]), body = createCharacter(rig, { split: true }), scene = new THREE.Scene();
rig.root.add(body.group); dress(rig); scene.add(rig.root);
const animations = bakeAll(rig);
rig.root.updateMatrixWorld(true);
rig.root.userData = { evenements: Object.fromEntries(animations.map((a) => [a.name, a.userData])) };
const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations, onlyVisible: false });
writeFileSync(file, Buffer.from(glb));
console.log(`${file} : ${(glb.byteLength / 1e6).toFixed(1)} Mo, ${rig.skeleton.bones.length} os, ${animations.length} animations`);
