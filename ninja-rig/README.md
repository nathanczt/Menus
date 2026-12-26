# Squelette ninja

Base articulée pour les personnages d'un jeu de combat ninja : 93 os (doigts, orteils, mâchoire, yeux, paupières,
sourcils et bouche compris), limites articulaires, 17 mouvements, 12 signes de mains, morphologie réglable
et 53 points d'attache pour la tenue et les armes.

- **Voir et essayer** : `npm install && npm start`, puis http://localhost:8080 (three.js vient d'un CDN, il faut internet)
- **Utiliser dans un moteur** : `ninja-rig.glb` (squelette + mannequin + animations)
- **Vérifier** : `npm test`

## Construire un personnage

1. **Morphologie** : partir d'un gabarit ou de ses propres valeurs (voir `MORPHS` et `MORPH_PRESETS` dans `rig.js`).
   Les animations sont recalculées pour chaque corps : les pieds restent au sol, les mains se rejoignent.
2. **Corps et visage** : remplacer `createMannequin` par son propre maillage, modelé sur la pose en T et pesé
   sur les mêmes noms d'os. `Parts.weights()` montre comment répartir un sommet entre plusieurs os (lèvres).
3. **Tenue et armes** : accrocher des objets aux points d'attache. `kit.js` est un exemple complet.
   Un vêtement qui se déforme (manche, pantalon) se pèse sur les os, comme le corps ; un pan libre utilise `Ribbon`.

```js
import { createRig } from './rig.js';
import { createMannequin } from './mannequin.js';
import { bakeAll } from './clips.js';

const rig = createRig({ height: 1.6, head: 1.25, shoulders: 0.9 });
scene.add(rig.root, createMannequin(rig));
rig.attach('socketBack', monSabre);                  // point d'attache
rig.setJoint('leftIndexProximal', 0, 0, -60);        // degrés, borné aux limites
const clips = bakeAll(rig);                          // THREE.AnimationClip[]
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `rig.js` | os, limites, morphologie, points d'attache, correspondance Mixamo |
| `solver.js` | cinématique inverse des bras et des jambes, doigts, visage |
| `hands.js` | poses de main, signes, expressions |
| `clips.js` | animations et repères de jeu |
| `mannequin.js`, `kit.js` | corps et tenue d'exemple |
| `viewer.js`, `index.html` | visionneuse |
| `export.mjs` | export GLB : `node export.mjs Kunoichi kunoichi.glb` |

## Conventions

Mètres, +Y en haut, regard vers +Z, gauche du personnage vers +X. Pose de repos en T, toutes rotations à zéro.
Noms d'os VRM 1.0. Le côté droit est le miroir du gauche : `(x, y, z)` devient `(x, -y, -z)`.
Les animations sont **sur place** : le jeu déplace le personnage (`speed` donne la vitesse en m/s pour un adulte).

Chaque animation porte des repères (`events`) : `coup` (os et force), `invulnerable`, `lacher`, `pas`, `signe`…
Dans le GLB, ils sont dans les `extras` du nœud `NinjaRig`.

## Importer le GLB

- **Godot, Blender** : import direct.
- **Unity** : paquet glTFast, puis associer les os à l'Avatar Humanoid.
- **Unreal** : importateur glTF intégré.
- **Mixamo** : `MIXAMO` (dans `rig.js`) donne la correspondance des noms. Les repères d'os diffèrent :
  passer par l'outil de reciblage du moteur, ne pas copier les rotations telles quelles.

## Limites connues

- Animations composées par pose clés, pas capturées : une bonne base, à affiner par un animateur.
- Pas de détection de collision entre membres : des doigts peuvent se traverser légèrement dans les signes.
- Quand un poignet devrait dépasser sa limite, il s'arrête dessus et la main s'écarte un peu de l'orientation voulue
  (jusqu'à 40° sur quelques images des gestes les plus rapides).
- Les signes sont des interprétations, à ajuster dans `SIGNS`.
