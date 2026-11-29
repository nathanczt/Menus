# Menus 🛒

Application web pour préparer ses courses de la semaine.

## Parcours
1. **Foyer** – nombre de personnes (dont enfants)
2. **Équipement** – four, micro-ondes, mixeur, air fryer, friteuse, mijoteuse, cocotte-minute, barbecue, wok : les recettes qui demandent un appareil absent sont écartées
3. **Planning** – repas cuisinés dans la semaine (midi / soir, du lundi au dimanche)
4. **Magasin** – choix de l'enseigne (Leclerc, Carrefour, Lidl, Biocoop… ou autre)
5. **Goûts** – aliments aimés / pas aimés, cuisines préférées, régime et allergies, curseur healthy ↔ plaisir, temps de cuisine, budget
6. **Récap** – résumé modifiable + **ce qu'il reste dans le frigo** (aliment, quantité, unité) :
   les menus privilégient les recettes qui utilisent ces restes (plutôt en début de semaine, sans qu'un même
   reste envahisse toute la semaine) et la liste de courses déduit ce que tu as déjà
7. **Menus** – menus de la semaine trouvés sur internet selon toutes les réponses : bouton « Changer » par repas, recette complète (ingrédients, étapes, lien vers l'original), coût estimé comparé au budget
8. **Valider** – enregistre la semaine (menus avec recettes complètes + liste de courses) dans **📚 Mes semaines**

## Mes semaines
Bouton en haut à droite. Chaque semaine enregistrée affiche sa date de sauvegarde, peut être renommée ou supprimée,
et s'ouvre sur deux onglets :
- **🍽️ Menus** : les repas jour par jour avec ingrédients, étapes et liens vers la recette d'origine ;
- **🛒 Liste de courses** : additionne les ingrédients, adapte les quantités au foyer, déduit le frigo et range par rayon.
  Cases à cocher (conservées), articles perso, copier / partager / imprimer.

Revalider après avoir changé un repas met à jour la même semaine ; « Préparer une nouvelle semaine » en crée une autre.

## Autres fonctions
- **🍱 Cuisiner en double** (étape Planning) : le dîner sert aussi pour le midi du lendemain ; quantités doublées dans la liste.
- **❤️ / 👎** sur chaque recette : les favoris reviennent plus souvent (liste dans Mes semaines), les 👎 ne reviennent plus.
- **🔄 Changer** propose des alternatives : plus rapide, plus healthy, moins chère, surprise.
- **👩‍🍳 Mode cuisine** : étapes en grand une par une, minuteurs détectés automatiquement, écran qui reste allumé.
- **🔄 Synchroniser et partager** (Mes semaines) : semaines, cases cochées et favoris synchronisés entre appareils
  et avec le foyer, via un Gist privé GitHub (clé limitée aux Gists) et un lien d'invitation.
- **📴 Hors ligne** : l'appli et les semaines enregistrées s'ouvrent sans réseau (service worker).

## Recettes
Les recettes viennent du [Livre de cuisine de Wikibooks](https://fr.wikibooks.org/wiki/Livre_de_cuisine)
(en français, CC BY-SA, privilégiées par défaut) et de [TheMealDB](https://www.themealdb.com) (gratuit, sans clé). L'appli télécharge le catalogue
(~500 plats principaux, mis en cache une semaine), filtre selon le régime, les allergies et ce que tu n'aimes pas,
puis classe les recettes selon tes goûts, tes cuisines préférées, le curseur healthy/plaisir, le temps de cuisine,
les enfants et le budget. Les titres et les étapes sont traduits en français avec [MyMemory](https://mymemory.translated.net)
(gratuit, limité à ~5000 caractères par jour : au-delà, les textes restent en anglais).

Le temps, le coût et le côté healthy/plaisir sont des estimations automatiques.

Les réponses sont enregistrées dans le navigateur (localStorage).

## Lancer
Aucune installation : ouvrir `index.html` dans un navigateur.

- **📅 Déplacer un repas** : sous chaque plat (étape Menus ou semaine enregistrée), choisis un autre repas de la semaine pour échanger leurs jours. Les restes 🍱 suivent le plat et la liste de courses se met à jour.
