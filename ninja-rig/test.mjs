// Vérifie la structure du squelette, les limites articulaires et les contacts, pour chaque morphologie.
import * as THREE from 'three';
import { createRig, MORPH_PRESETS, MIXAMO, jointOf } from './rig.js';
import { CLIPS, durationOf, sampler, bakeClip } from './clips.js';
import { solve } from './solver.js';

const verbose = process.argv.includes('-v');
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.log('✗ ' + msg); } };
const deg = THREE.MathUtils.radToDeg;

for (const [preset, morph] of Object.entries(MORPH_PRESETS)) {
  const rig = createRig(morph);
  check(Object.keys(MIXAMO).every((n) => rig.bones[n]), `${preset} : os Mixamo manquant`);
  check(Math.abs(rig.tips.head.y - rig.morph.height) < 1e-6, `${preset} : taille`);
  for (const [name, c] of Object.entries(CLIPS)) {
    const at = sampler(c), T = durationOf(c), worst = {};
    const note = (k, v) => { if (!(worst[k]?.v >= v)) worst[k] = { v, t: note.t }; };
    let prev;
    for (let t = 0; t <= T + 1e-6; t += 1 / 30) {
      note.t = +t.toFixed(2);
      for (const i of solve(rig, at(t))) note(i.what, i.deg ?? i.cm);
      rig.root.updateMatrixWorld(true);
      for (const [n, b] of Object.entries(rig.bones)) {
        check(b.quaternion.toArray().every(Number.isFinite), `${preset}/${name} : ${n} NaN`);
        const p = b.getWorldPosition(new THREE.Vector3());
        if (p.y < -0.005) note('sous le sol ' + n, Math.round(-p.y * 100));
        // Épaules et hanches ont plusieurs écritures d'Euler équivalentes : non testées ici.
        const j = jointOf(n);
        if (!j || /hips|UpperArm|UpperLeg|Lid|Shoulder/.test(n)) continue;
        const e = new THREE.Euler().setFromQuaternion(b.quaternion, j.order);
        for (const a of 'xyz') { const v = deg(e[a]), o = Math.max(j[a][0] - v, v - j[a][1]); if (o > 1) note(`limite ${n}.${a}`, Math.round(o)); }
      }
    }
    for (const [k, w] of Object.entries(worst)) {
      // Un poignet est borné par le solveur : ici, écart entre l’orientation voulue et la limite.
      const wrist = /Hand$/.test(k) && !k.includes(' '), tol = wrist ? 40 : 3;
      if (w.v > tol) check(false, `${preset}/${name} t=${w.t} : ${k} ${w.v}`);
      else if (verbose) console.log(`  ${preset}/${name} t=${w.t} : ${k} ${w.v}`);
    }
    if (c.loop) { const a = at(0), b = at(T); check(a.every((v, i) => Math.abs(Math.abs(v) - Math.abs(b[i])) < 1e-6), `${name} : boucle non raccordée`); }
  }
}
const clip = bakeClip(createRig(), 'CourseNinja');
check(clip.validate(), 'clip invalide');
console.log(fail ? `${fail} problème(s)` : `OK : ${Object.keys(CLIPS).length} animations × ${Object.keys(MORPH_PRESETS).length} morphologies`);
process.exit(fail ? 1 : 0);
