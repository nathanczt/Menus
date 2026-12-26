# Squelette ninja

Base articulée pour les personnages d'un jeu de combat ninja : 95 os (doigts, orteils, mâchoire, yeux, paupières,
sourcils et bouche compris), limites articulaires, 17 mouvements, 12 signes de mains, morphologie réglable
et 53 points d'attache pour la tenue et les armes.

- **Voir et essayer** : `npm install && npm start`, puis http://localhost:8080 (three.js vient d'un CDN, il faut internet)
- **Utiliser dans un moteur** : `ninja-rig.glb` (squelette + corps + tenue + animations)
- **Vérifier** : `npm test`

## Construire un personnage

1. **Morphologie** : partir d'un gabarit ou de ses propres valeurs (voir `MORPHS` et `MORPH_PRESETS` dans `rig.js`).
   Les animations sont recalculées pour chaque corps : les pieds restent au sol, les mains se rejoignent.
2. **Corps et tenue** : `createCharacter` donne un corps d'une seule peau et une tenue noire dont chaque pièce est pesée
   sur les mêmes os. La veste et le pantalon viennent de l'artefact « Tenue ninja en 3D » (`tenue/source`). `wear({ veste: false })` retire une pièce ; la peau cachée par un vêtement porté n'est pas dessinée.
   Les couleurs se changent par `colors` (voir `COLORS` dans `body.js`), les formes du corps dans `build-body.mjs`,
   l'ajustement de la tenue dans `outfit-fit.mjs`, puis `npm run build` et `npm run export`. La veste et le pantalon ont
   leurs textures (`tenue/*.jpg`) : une couleur donnée les remplace par un tissu uni.
3. **Tenue et armes** : accrocher des objets aux points d'attache. `kit.js` est un exemple complet.
   Un vêtement qui se déforme (manche, pantalon) se pèse sur les os, comme le corps ; un pan libre utilise `Ribbon`.

```js
import { createRig } from './rig.js';
import { createCharacter, loadBody } from './body.js';
import { bakeAll } from './clips.js';

await loadBody();
const rig = createRig({ height: 1.6, head: 1.25, shoulders: 0.9 });
const perso = createCharacter(rig, { colors: { bandes: '#2a5db0' } });
scene.add(rig.root, perso.group);
perso.wear({ veste: false });                         // veste, pantalon, sandales, accessoires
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
| `body.js` | corps et vêtements : morphologie, couleurs, pièces portées |
| `kit.js` | accessoires rigides (bandeau, sacoche, sabre) et rubans |
| `build-body.mjs` | sculpte le corps, les bandes et les sandales, écrit `body-data.js` (généré) |
| `fit-outfit.mjs`, `outfit-fit.mjs` | ajuste la veste et le pantalon au corps, écrit `outfit-data.js` (généré) ; réglages |
| `tenue/` | textures de la tenue et modèles d'origine |
| `parts.js` | petits volumes (visage) et affichage des os |
| `viewer.js`, `index.html` | visionneuse |
| `export.mjs` | export GLB : `node export.mjs Kunoichi kunoichi.glb` |

## Conventions

Mètres, +Y en haut, regard vers +Z, gauche du personnage vers +X. Pose de repos en T, toutes rotations à zéro.
Noms d'os VRM 1.0. Le côté droit est le miroir du gauche : `(x, y, z)` devient `(x, -y, -z)`.
Les animations sont **sur place** : le jeu déplace le personnage (`speed` donne la vitesse en m/s pour un adulte).

Chaque animation porte des repères (`events`) : `coup` (os et force), `invulnerable`, `lacher`, `pas`, `signe`…
Dans le GLB, ils sont dans les `extras` du nœud `NinjaRig`.

## Importer le GLB

Les maillages `corps_sous_…` et `sous_sous_…` sont les zones cachées par les pièces nommées ensuite :
les masquer quand l'une de ces pièces est portée, les montrer sinon (`extras.cacheSous`). Les rubans simulés ne sont pas exportés.

- **Godot, Blender** : import direct.
- **Unity** : paquet glTFast, puis associer les os à l'Avatar Humanoid.
- **Unreal** : importateur glTF intégré.
- **Mixamo** : `MIXAMO` (dans `rig.js`) donne la correspondance des noms. Les repères d'os diffèrent :
  passer par l'outil de reciblage du moteur, ne pas copier les rotations telles quelles.

## Limites connues

- Vêtements déformés par les os, sans simulation de tissu. De près, de petits plis cassés restent visibles aux aisselles et aux hanches dans les poses extrêmes.
  Dans le GLB, le tissu n'a pas d'envers : rendre les matières `veste` et `pantalon` visibles des deux côtés si le moteur montre un jour à l'emmanchure.
- Le ruban du bandeau contourne la tête et le buste de façon approchée et peut les traverser.
- Animations composées par pose clés, pas capturées : une bonne base, à affiner par un animateur.
- Pas de détection de collision entre membres : des doigts peuvent se traverser légèrement dans les signes.
- Quand un poignet devrait dépasser sa limite, il s'arrête dessus et la main s'écarte un peu de l'orientation voulue
  (jusqu'à 40° sur quelques images des gestes les plus rapides).
- Les signes sont des interprétations, à ajuster dans `SIGNS`.
