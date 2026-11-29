# Menus 🛒

Application web pour préparer ses courses de la semaine.

## Parcours
1. **Foyer** – nombre de personnes (dont enfants)
2. **Planning** – repas cuisinés dans la semaine (midi / soir, du lundi au dimanche)
3. **Magasin** – choix de l'enseigne (Leclerc, Carrefour, Lidl, Biocoop… ou autre)
4. **Goûts** – aliments aimés / pas aimés, cuisines préférées, régime et allergies, curseur healthy ↔ plaisir, temps de cuisine, budget
5. **Récap** – résumé modifiable + **ce qu'il reste dans le frigo** (aliment, quantité, unité) :
   les menus privilégient les recettes qui utilisent ces restes (plutôt en début de semaine, sans qu'un même
   reste envahisse toute la semaine) et la liste de courses déduit ce que tu as déjà
6. **Menus** – menus de la semaine trouvés sur internet selon toutes les réponses : bouton « Changer » par repas, recette complète (ingrédients, étapes, lien vers l'original), coût estimé comparé au budget
7. **Courses** – après validation des menus : liste de courses qui additionne les ingrédients de tous les repas,
   adapte les quantités au foyer (enfant = 0,6 portion, recettes d'origine pour 4) et range tout par rayon
   (fruits & légumes, boucherie, poissonnerie, crèmerie, épicerie, boulangerie, placard). Cases à cocher,
   articles perso, copier / partager / imprimer.

## Recettes
Les recettes viennent de [TheMealDB](https://www.themealdb.com) (gratuit, sans clé). L'appli télécharge le catalogue
(~500 plats principaux, mis en cache une semaine), filtre selon le régime, les allergies et ce que tu n'aimes pas,
puis classe les recettes selon tes goûts, tes cuisines préférées, le curseur healthy/plaisir, le temps de cuisine,
les enfants et le budget. Les titres et les étapes sont traduits en français avec [MyMemory](https://mymemory.translated.net)
(gratuit, limité à ~5000 caractères par jour : au-delà, les textes restent en anglais).

Le temps, le coût et le côté healthy/plaisir sont des estimations automatiques.

Les réponses sont enregistrées dans le navigateur (localStorage).

## Lancer
Aucune installation : ouvrir `index.html` dans un navigateur.
