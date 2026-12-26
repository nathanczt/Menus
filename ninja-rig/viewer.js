import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRig, MORPHS, MORPH_PRESETS, fullMorph, jointOf } from './rig.js';
import { createBoneView } from './parts.js';
import { createCharacter, loadBody, GARMENTS } from './body.js';
import { CLIPS, bakeAll } from './clips.js';
import { applyFace, applyFingers } from './solver.js';
import { HAND, FACES, FACE_LABELS, fingers } from './hands.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dress, createKunai } from './kit.js';

const $ = (id) => document.getElementById(id);
const fmt = (n, d = 2) => n.toFixed(d).replace('.', ',');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { clip: 'Garde', morph: fullMorph(), show: { body: true, bones: false, sockets: false, kit: true }, speed: 1, face: null, joint: 'leftIndexProximal', side: 'left', pose: null, tab: 'moves', worn: Object.fromEntries(Object.keys(GARMENTS).map((g) => [g, true])) };

// ---- Scène ----
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
camera.position.set(1.9, 1.5, 4.6);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true; orbit.minDistance = 0.35; orbit.maxDistance = 9; orbit.target.set(0, 0.92, 0);
scene.add(new THREE.HemisphereLight('#fff6ee', '#8a5a6a', 1.7));
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35; }
const sun = new THREE.DirectionalLight('#ffffff', 2.4);
sun.position.set(2.5, 5, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.01;
Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.8, bottom: -1.5 });
scene.add(sun);
const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 72), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.16, depthWrite: false }));
disc.rotation.x = -Math.PI / 2; disc.position.y = -0.004;
const shade = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.ShadowMaterial({ color: '#3a0d10', opacity: 0.42 }));
shade.rotation.x = -Math.PI / 2; shade.position.y = -0.002; shade.receiveShadow = true;
scene.add(disc, shade);

// ---- Personnage ----
let rig, body, boneView, kit, markers, kunai, orb, mixer, actions, current;
function build() {
  const time = current ? current.time / current.getClip().duration : 0;
  if (rig) {
    mixer.stopAllAction(); kit.remove(); scene.remove(rig.root, body.group, boneView);
    body.dispose(); boneView.geometry.dispose(); boneView.material.dispose();
    for (const r of kit.ribbons) r.mesh.geometry.dispose();
    rig.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    rig.skeleton.dispose();
  }
  rig = createRig(state.morph);
  body = createCharacter(rig, { worn: worn() }); boneView = createBoneView(rig);
  scene.add(rig.root, body.group, boneView);
  kit = dress(rig); for (const r of kit.ribbons) scene.add(r.mesh);
  markers = Object.keys(rig.sockets).map((n) => {
    const s = (/(Thumb|Index|Middle|Ring|Little|Toe\d)Tip$/.test(n) ? 0.013 : 0.045) * rig.scale, m = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.45), new THREE.MeshBasicMaterial({ color: '#0aa5a0', depthTest: false, transparent: true }));
    m.renderOrder = 11; return rig.attach(n, m);
  });
  kunai = createKunai(rig.scale); rig.attach('rightSocketGrip', kunai);
  orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075 * rig.scale, 4), new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.8 }));
  orb.position.y = -0.05 * rig.scale; rig.attach('rightSocketPalm', orb);
  const clips = bakeAll(rig);
  mixer = new THREE.AnimationMixer(rig.root); actions = {}; current = null;
  for (const c of clips) {
    const a = actions[c.name] = mixer.clipAction(c);
    if (!c.userData.loop) a.clampWhenFinished = false;
  }
  start(state.clip, 0, time);
  if (state.pose) usePose(state.pose);
  applyShow();
}
const worn = () => Object.fromEntries(Object.keys(GARMENTS).map((g) => [g, state.show.kit && state.worn[g]]));
function applyShow() {
  const s = state.show;
  body.group.visible = s.body; body.wear(worn());
  body.group.traverse((o) => { if (o.isMesh) { o.material.transparent = s.bones; o.material.opacity = s.bones ? 0.45 : 1; o.material.needsUpdate = true; } });
  boneView.visible = s.bones; markers.forEach((m) => { m.visible = s.sockets; });
  const extra = s.kit && state.worn.accessoires;
  const jacket = s.kit && state.worn.veste; kit.sit(jacket);
  kit.objects.forEach((o) => { o.visible = extra; }); kit.ribbons.forEach((r) => { r.mesh.visible = extra; });
}
function start(name, fade = 0.18, at = 0) {
  const next = actions[name];
  state.clip = name;
  if (fade > 0 && current && current !== next) { next.reset().play(); next.crossFadeFrom(current, fade, false); }
  else { mixer.stopAllAction(); next.reset().setEffectiveWeight(1).play(); }
  current = next; next.time = at * next.getClip().duration;
}

// ---- Pose manuelle : fige l'animation et laisse la main aux curseurs ----
const readPose = () => Object.fromEntries(Object.entries(rig.bones).map(([n, b]) => [n, b.quaternion.toArray()]));
function usePose(p) {
  mixer.stopAllAction();
  for (const [n, q] of Object.entries(p)) rig.bones[n].quaternion.fromArray(q);
}
function freeze() {
  if (state.pose) return;
  setPlaying(false);
  state.pose = readPose(); const hp = rig.bones.hips.position.clone();
  usePose(state.pose); rig.bones.hips.position.copy(hp); refresh();
}
function thaw() { state.pose = null; rig.reset(); }

// ---- Interface ----
const btn = (label, on, attrs = {}) => { const b = document.createElement('button'); b.textContent = label; b.type = 'button'; Object.entries(attrs).forEach(([k, v]) => b.setAttribute(k, v)); b.onclick = on; return b; };
const head = (t) => { const h = document.createElement('h2'); h.textContent = t; return h; };
const chips = (...c) => { const d = document.createElement('div'); d.className = 'chips'; d.append(...c); return d; };
function slider(id, label, min, max, step, value, show, on) {
  const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input');
  l.className = 's'; l.append(label, o, i); Object.assign(i, { type: 'range', id, min, max, step }); i.value = value; o.textContent = show(+value);
  i.oninput = () => { o.textContent = show(+i.value); on(+i.value); };
  return l;
}
const TABS = { moves: 'Mouvements', joints: 'Articulations', body: 'Morphologie', face: 'Visage', outfit: 'Tenue' };
const SHOW = { body: 'Corps', bones: 'Os', kit: 'Tenue', sockets: 'Attaches' };
const wearBtns = {}, clipBtns = {}, tabBtns = {}, showBtns = {}, sideBtns = {}, faceBtns = {};
for (const [k, l] of Object.entries(TABS)) $('tabs').append(tabBtns[k] = btn(l, () => { state.tab = k; refresh(); }, { role: 'tab', 'aria-controls': 't-' + k }));
for (const [k, l] of Object.entries(SHOW)) $('show').append(showBtns[k] = btn(l, () => { state.show[k] = !state.show[k]; if (k === 'kit' && state.show.kit && !Object.values(state.worn).some(Boolean)) for (const g in GARMENTS) state.worn[g] = true; applyShow(); refresh(); }));
for (const g of [...new Set(Object.values(CLIPS).map((c) => c.group))]) {
  $('t-moves').append(head(g === 'Signes' ? 'Signes de mains' : g), chips(...Object.entries(CLIPS).filter(([, c]) => c.group === g).map(([n, c]) =>
    clipBtns[n] = btn(c.label, () => { const cut = !!state.pose; if (cut) thaw(); setPlaying(true); start(n, cut ? 0 : 0.15); refresh(); }))));
}

const SIDE = (n) => (n.startsWith('left') ? ' gauche' : n.startsWith('right') ? ' droite' : '');
const names = {
  hinge: { x: 'Pliure', y: 'Pliure', z: 'Pliure' }, trunk: { x: 'Avant / arrière', y: 'Rotation', z: 'Inclinaison' },
  UpperArm: { x: 'Rotation du bras', y: 'Avant / arrière', z: 'Lever / baisser' }, Shoulder: { y: 'Avant / arrière', z: 'Hausser' },
  LowerArm: { x: 'Rotation de la paume', y: 'Pliure' }, Hand: { x: 'Rotation', y: 'Côté', z: 'Pliure' }, UpperLeg: { x: 'Avant / arrière', y: 'Rotation', z: 'Écart' },
  Foot: { x: 'Pointe / flexion', y: 'Rotation', z: 'Bascule' }, ThumbMetacarpal: { x: 'Opposition', y: 'Rapprocher', z: 'Bascule' }, Proximal: { y: 'Écart', z: 'Pliure' },
  toe: { x: 'Pliure', y: 'Écart' }, Eye: { x: 'Haut / bas', y: 'Côté' },
};
const axisName = (n, a) => { const k = n.replace(/^(left|right)/, ''); return (names[k] ?? (/^(Index|Middle|Ring|Little)Proximal/.test(k) ? names.Proximal : /^Toe\dProximal/.test(k) ? names.toe : /^[a-z]/.test(n) && !SIDE(n) ? names.trunk : names.hinge))[a] ?? a; };
function axes() {
  const j = jointOf(state.joint), e = new THREE.Euler().setFromQuaternion(rig.bones[state.joint].quaternion, j.order), box = $('axes');
  box.replaceChildren();
  const v = {};
  for (const a of 'xyz') {
    v[a] = Math.min(j[a][1], Math.max(j[a][0], THREE.MathUtils.radToDeg(e[a])));
    if (j[a][0] === j[a][1]) continue;
    box.append(slider('ax-' + a, axisName(state.joint, a), ...j[a], 1, Math.round(v[a]), (x) => Math.round(x) + '°', (x) => {
      freeze(); v[a] = x; rig.setJoint(state.joint, v.x, v.y, v.z); state.pose = readPose();
    }));
  }
}
const jointNames = () => Object.keys(rig.bones).filter((n) => { const j = jointOf(n); return j && 'xyz'.split('').some((a) => j[a][0] !== j[a][1]); });
function edit(fn) { freeze(); fn(); state.pose = readPose(); axes(); refresh(); }
for (const [s, l] of [['left', 'Gauche'], ['right', 'Droite']]) $('hside').append(sideBtns[s] = btn(l, () => { state.side = s; refresh(); }));
const HL = { repos: 'Repos', ouverte: 'Ouverte', lame: 'Tranchant', poing: 'Poing', griffe: 'Griffe', prise: 'Prise d\'arme', lancer: 'Lancer', deuxDoigts: 'Deux doigts', indexLeve: 'Index levé', cornes: 'Cornes' };
for (const [k, l] of Object.entries(HL)) $('hands').append(btn(l, () => edit(() => applyFingers(rig, state.side, fingers(HAND[k])))));
$('joint').onchange = (e) => { state.joint = e.target.value; axes(); };
$('tpose').onclick = () => { state.pose ??= {}; setPlaying(false); mixer.stopAllAction(); rig.reset(); state.pose = readPose(); axes(); refresh(); };
$('mirror').onclick = () => edit(() => { for (const n of Object.keys(rig.bones)) if (n.startsWith('left')) { const q = rig.bones[n].quaternion; rig.bones['right' + n.slice(4)].quaternion.set(q.x, -q.y, -q.z, q.w); } });
$('copy').onclick = async () => {
  const p = Object.fromEntries(Object.entries(readPose()).filter(([, q]) => q[3] < 0.99999).map(([n, q]) => [n, q.map((x) => +x.toFixed(4))]));
  try { await navigator.clipboard.writeText(JSON.stringify(p)); $('copied').textContent = `Pose copiée : ${Object.keys(p).length} os, en quaternions.`; }
  catch { $('copied').textContent = 'Le navigateur a refusé la copie.'; }
};
let queued = false;
const rebuild = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; build(); }); } };
function morphTab() {
  $('t-body').replaceChildren(head('Gabarits'), chips(...Object.entries(MORPH_PRESETS).map(([n, m]) =>
    btn(n, () => { state.morph = fullMorph(m); morphTab(); rebuild(); }, { 'aria-pressed': JSON.stringify(fullMorph(m)) === JSON.stringify(state.morph) }))), head('Réglages'),
  ...Object.entries(MORPHS).map(([k, d]) => slider('m-' + k, d.label, d.min, d.max, 0.01, state.morph[k], (v) => fmt(v), (v) => { state.morph[k] = v; rebuild(); })));
}
$('t-face').append(head('Expression'), chips(faceBtns.auto = btn('Selon le mouvement', () => { state.face = null; refresh(); }),
  ...Object.entries(FACE_LABELS).map(([k, l]) => faceBtns[k] = btn(l, () => { state.face = [...FACES[k]]; faceKey = k; faceSliders(); refresh(); }))), Object.assign(document.createElement('div'), { id: 'fs' }), chips(btn('Voir de près', () => {
  const h = rig.bones.head.getWorldPosition(new THREE.Vector3()); h.y += 0.09 * rig.scale; orbit.target.copy(h); camera.position.copy(h).add(new THREE.Vector3(0.25, 0.05, 1.05)); }),
btn('Vue entière', () => { orbit.target.set(0, 0.92, 0); camera.position.set(1.9, 1.5, 4.6); })));
let faceKey = null;
function faceSliders() {
  const f = state.face ?? FACES.neutre;
  $('fs').replaceChildren(head('Réglages'), ...[['Hauteur des sourcils', -1, 1.5], ['Sourcils froncés', -1, 1], ['Paupières fermées', -0.15, 1], ['Bouche ouverte', 0, 1], ['Coins de la bouche', -1, 1]].map(([l, a, b], i) =>
    slider('f-' + i, l, a, b, 0.01, f[i], (v) => fmt(v), (v) => { state.face ??= [...f]; state.face[i] = v; faceKey = null; refresh(); })));
}
// Une pièce cliquée alors que toute la tenue est masquée : on remet seulement celle-là.
const wearAll = (on) => { state.show.kit = on; for (const g in GARMENTS) state.worn[g] = on; applyShow(); refresh(); };
$('t-outfit').append(head('Tenue noire'), chips(btn('Tout afficher', () => wearAll(true)), btn('Tout masquer', () => wearAll(false))), head('Pièce par pièce'),
  chips(...Object.entries(GARMENTS).map(([g, l]) => wearBtns[g] = btn(l, () => {
    if (!state.show.kit) { state.show.kit = true; for (const o in GARMENTS) state.worn[o] = o === g; } else state.worn[g] = !state.worn[g];
    if (!Object.values(state.worn).some(Boolean)) state.show.kit = false;
    applyShow(); refresh();
  }))), Object.assign(document.createElement('p'), { textContent: 'Sous la tenue, le corps complet porte un sous-vêtement noir. Chaque vêtement est lié aux mêmes os que la peau.' }));
function refresh() {
  for (const [k, b] of Object.entries(wearBtns)) b.setAttribute('aria-pressed', state.show.kit && state.worn[k]);
  for (const [k, b] of Object.entries(tabBtns)) { b.setAttribute('aria-selected', k === state.tab); $('t-' + k).hidden = k !== state.tab; }
  for (const [k, b] of Object.entries(showBtns)) b.setAttribute('aria-pressed', state.show[k]);
  for (const [k, b] of Object.entries(clipBtns)) b.setAttribute('aria-pressed', !state.pose && k === state.clip);
  for (const [k, b] of Object.entries(sideBtns)) b.setAttribute('aria-pressed', k === state.side);
  for (const [k, b] of Object.entries(faceBtns)) b.setAttribute('aria-pressed', k === 'auto' ? !state.face : !!state.face && k === faceKey);
  $('now').textContent = state.pose ? 'Pose manuelle' : (CLIPS[state.clip].group === 'Signes' ? 'Signe : ' : '') + CLIPS[state.clip].label;
  $('play').style.opacity = state.pose ? 0.55 : 1;
}
let playing = !calm;
function setPlaying(p) { playing = p; $('toggle').textContent = p ? 'Pause' : 'Lecture'; }
$('toggle').onclick = () => { if (state.pose) { thaw(); current = null; start(state.clip, 0); setPlaying(true); refresh(); } else setPlaying(!playing); };
/** Après un saut dans le temps, le ruban repart de zéro au lieu d'être projeté. */
const settle = () => { for (const r of kit.ribbons) r.ready = false; };
$('seek').oninput = (e) => { if (state.pose) { thaw(); current = null; start(state.clip, 0); refresh(); } setPlaying(false); current.time = e.target.value * current.getClip().duration * 0.9999; mixer.update(0); settle(); };
$('speed').onclick = () => { state.speed = { 1: 0.5, 0.5: 0.25, 0.25: 1 }[state.speed]; $('speed').textContent = '×' + String(state.speed).replace('.', ','); };

// Clic sans glisser : sélectionne l'articulation la plus proche à l'écran.
let down;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const r = canvas.getBoundingClientRect(); let best, bd = 26;
  for (const n of jointNames()) {
    const p = rig.bones[n].getWorldPosition(new THREE.Vector3()).project(camera);
    const d = Math.hypot((p.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - p.y) / 2 * r.height - (e.clientY - r.top)) + p.z * 0.01;
    if (d < bd) { bd = d; best = n; }
  }
  if (best) { state.joint = best; state.tab = 'joints'; $('joint').value = best; axes(); refresh(); }
});
const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#0aa5a0', transparent: true, opacity: 0.6, depthTest: false }));
ring.renderOrder = 12; scene.add(ring);

// ---- Boucle ----
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 40 : 32; camera.updateProjectionMatrix();
}).observe(canvas.parentElement);
const clock = new THREE.Clock(), wind = new THREE.Vector3();
let shownFor = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1), c = CLIPS[state.clip];
  if (!state.pose) {
    const step = playing ? dt * state.speed : 0, t0 = current.time;
    mixer.update(step);
    const t = current.time, T = current.getClip().duration;
    if (document.activeElement !== $('seek') || playing) $('seek').value = t / T;
    $('clock').textContent = `${fmt(t)} / ${fmt(T)} s`;
    if (step) for (const e of c.events ?? []) if (t >= t0 ? e.t >= t0 && e.t < t : e.t >= t0 || e.t < t) { $('marks').textContent = LABEL(e); shownFor = 0.45; }
    if ((shownFor -= step) < 0 && playing) $('marks').textContent = '';
    kunai.visible = c.prop === 'kunai' && (t < 0.37 || t > 0.8);
    orb.visible = c.prop === 'energie' && t > 0.3 && t < 1.5;
    orb.scale.setScalar(Math.min(1, (t - 0.3) / 0.6) * (1 + Math.sin(t * 60) * 0.05) || 0.01);
  } else { kunai.visible = orb.visible = false; $('marks').textContent = ''; }
  if (state.face) applyFace(rig, state.face);
  rig.root.updateMatrixWorld(true);
  wind.set(0, 0, state.pose ? 0 : -(c.speed ?? 0) * 6);
  const thick = state.show.kit && state.worn.veste ? 0.045 : 0;
  const solids = [['head', 0.085, 0.105 * rig.morph.head], ['neck', 0.03, thick + 0.085 * Math.sqrt(rig.morph.bulk)], ['upperChest', 0.05, thick + 0.150 * Math.sqrt(rig.morph.bulk)], ['chest', 0, thick + 0.135 * Math.sqrt(rig.morph.bulk)]].map(([n, up, r]) => ({ p: rig.bones[n].localToWorld(new THREE.Vector3(0, up * rig.scale, 0)), r: r * rig.scale }));
  for (const r of kit.ribbons) r.update(dt, wind, solids);
  ring.visible = state.tab === 'joints';
  if (ring.visible) { rig.bones[state.joint].getWorldPosition(ring.position); ring.scale.setScalar((/Thumb|Index|Middle|Ring|Little|Toe\d|Eye|Lid|Brow/.test(state.joint) ? 0.012 : 0.05) * rig.scale); }
  orbit.update(); renderer.render(scene, camera);
}
const LABEL = (e) => ({ pas: 'Pas', decollage: 'Décollage', atterrissage: 'Atterrissage', invulnerable: 'Invulnérable', garde: 'Garde levée', coup: `Coup porté, force ${e.force}`, lacher: 'Kunai lâché', signe: e.signe, technique: 'Technique !', charge: 'Charge', 'au-sol': 'Au sol' }[e.type]);

function boot(d) {
  if (d?.state) Object.assign(state, d.state);
  build(); morphTab(); faceSliders();
  for (const n of jointNames()) $('joint').append(new Option(jointOf(n).label + SIDE(n), n));
  $('joint').value = state.joint; axes(); setPlaying(playing); refresh();
  $('speed').textContent = '×' + String(state.speed).replace('.', ',');
  renderer.setAnimationLoop(frame);
}
await loadBody();
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ state }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
Object.assign(window, { ninja: { state, applyShow, refresh, get rig() { return rig; }, get body() { return body; }, camera, orbit, seek(n, t) { if (state.pose) thaw(); start(n, 0, t); mixer.update(0); settle(); rig.root.updateMatrixWorld(true); setPlaying(false); refresh(); } } });
