// Liste de courses : additionne les ingrédients des menus validés,
// adapte les quantités au foyer et range par rayon.

const RECIPE_SERVINGS = 4; // les recettes TheMealDB sont en général prévues pour 4

const AISLES = [
  { id: "legumes", label: "🥕 Fruits & légumes" },
  { id: "boucherie", label: "🥩 Boucherie & volaille" },
  { id: "poisson", label: "🐟 Poissonnerie" },
  { id: "cremerie", label: "🧀 Crèmerie & œufs" },
  { id: "epicerie", label: "🍝 Épicerie salée" },
  { id: "boulangerie", label: "🥖 Boulangerie" },
  { id: "autres", label: "🛍️ Autres" },
  { id: "placard", label: "🧂 Placard – vérifie si tu en as déjà" },
  { id: "frigo", label: "🧊 Déjà dans ton frigo – rien à acheter" },
];

// L'ordre compte : la première règle qui correspond gagne
const AISLE_RULES = [
  ["ignore", /^(water|cold water|hot water|boiling water|ice|ice cubes|warm water)$/],
  ["legumes", /\bmushrooms?\b/],
  ["placard", /\bsalt\b|\bpowder\b|\bvinegar\b|\bsugar\b|\bmustard\b/],
  ["placard", /\b(flakes|lard|suet|goose fat|duck fat|shortening|starch|molasses|treacle|golden syrup|tamarind|mirin|sake|horseradish|bouquet garni|marjoram dried)\b/],
  ["placard", /^(salt|sea salt|kosher salt|table salt|(black |white |ground )?pepper|peppercorns?|black peppercorns)$/],
  ["placard", /\b(oil|vinegar|soy sauce|fish sauce|oyster sauce|hoisin|worcestershire|tabasco|tobasco|hot ?sauce|chill?i sauce|sweet chilli sauce|barbe(que|cue) sauce|bbq sauce|sriracha|ketchup|mustard|mayonnaise|honey|maple syrup|sugar|flour|cornflour|cornstarch|corn starch|baking powder|baking soda|bicarbonate|yeast|vanilla|stock cubes?|bouillon|gelatine?)\b/],
  ["placard", /\b(cumin|paprika|turmeric|cinnamon|nutmeg|cardamom|cloves|oregano|bay lea(f|ves)|chill?i (powder|flakes)|curry powder|garam masala|allspice|cayenne|star anise|saffron|seeds|garlic powder|onion powder|five spice|mixed spice|mixed herbs|dried \w+|ground \w+|italian seasoning|herbes de provence|sesame|msg|seasoning|spice)\b/],
  ["epicerie", /\b(stock|broth|coconut (milk|cream)|peanut butter|tinned|canned|chopped tomatoes|plum tomatoes|passata|tomato (puree|paste|sauce)|tomato ketchup|rice|pasta|spaghetti|penne|linguine|tagliatelle|macaroni|lasagne|lasagna|fettuccine|rigatoni|fusilli|orzo|noodles|couscous|quinoa|bulgur|lentils?|chickpeas?|kidney beans|black beans|cannellini|butter beans|baked beans|beans|tortillas?|taco|olives?|capers|almonds?|walnuts?|cashews?|peanuts?|pine nuts|pistachios?|hazelnuts?|raisins|sultanas|dates|prunes|apricots dried|curry paste|tahini|pesto|breadcrumbs|panko|crackers|chocolate|cocoa|tuna tin|sweetcorn|corn|pickles?|gherkins?|jam|wine|beer|sherry|rum|brandy)\b/],
  ["cremerie", /\b(milk|butter|cream|creme fraiche|crème fraîche|cheese|cheddar|parmesan|parmigiano|mozzarella|feta|halloumi|ricotta|mascarpone|gruy[eè]re|emmental|brie|pecorino|gorgonzola|stilton|yogh?urt|ghee|eggs?|egg yolks?|egg whites?|buttermilk|quark|paneer|tofu)\b/],
  ["poisson", /\b(salmon|tuna|cod|haddock|mackerel|sardines?|anchov(y|ies)|trout|tilapia|monkfish|sea bass|white fish|fish|prawns?|shrimps?|crab|lobster|mussels?|clams?|scallops?|squid|octopus|oysters?|crayfish|langoustines?|smoked salmon)\b/],
  ["boucherie", /\b(chicken|beef|steak|brisket|mince|minced|pork|bacon|ham|chorizo|pancetta|prosciutto|lardons?|gammon|salami|pepperoni|sausages?|lamb|mutton|turkey|duck|veal|venison|goat|oxtail|liver|meatballs|ribs)\b/],
  ["boulangerie", /\b(bread|baguette|buns?|rolls?|pitta|pita|naan|brioche|ciabatta|sourdough|flatbreads?|wraps?|pastry|puff pastry|pizza dough)\b/],
  ["legumes", /\b(tomato|tomatoes|onions?|shallots?|garlic|ginger|potato(es)?|sweet potato(es)?|carrots?|celery|leeks?|courgettes?|zucchini|aubergines?|eggplants?|broccoli|cauliflower|spinach|kale|cabbage|lettuce|rocket|watercress|cucumber|peppers?|chill?i(es|s)?|chilies|birds?-eye|jalape[nñ]os?|scotch bonnet|mushrooms?|green beans|peas|mangetout|asparagus|beetroot|squash|pumpkin|avocados?|lemons?|limes?|oranges?|apples?|pears?|bananas?|mangoes?|mango|papaya|pineapple|berries|strawberries|raspberries|blueberries|grapes|fennel|radish(es)?|corn on the cob|parsley|coriander|cilantro|basil|mint|dill|chives|rosemary|thyme|sage|tarragon|lemongrass|spring onions?|scallions?|bean sprouts|pak choi|bok choy|okra|plantain|yam|cassava|sprouts|herbs|salad|swede|turnips?|celeriac|galangal|marjoram|coconut|water chestnuts?|bamboo shoots?|jerusalem artichokes?|parsnips?|kaffir|lime leaves|cranberr(y|ies)|chestnuts?)\b/],
  ["epicerie", /\b(hummus|sauerkraut|soya beans?|chimichurri|pico de gallo|frozen)\b/],
];

const NAME_SYNONYMS = {
  "garlic clove": "garlic", "garlic cloves": "garlic", "minced garlic": "garlic", "cloves garlic": "garlic", "garlic, minced": "garlic",
  "onions": "onion", "brown onion": "onion", "yellow onion": "onion", "white onion": "onion", "chopped onion": "onion",
  "red onions": "red onion", "eggs": "egg", "free-range eggs": "egg", "large eggs": "egg", "tomatoes": "tomato",
  "carrots": "carrot", "potatoes": "potato", "chicken breasts": "chicken breast", "chicken thighs": "chicken thigh",
  "spring onions": "spring onion", "scallions": "spring onion", "green onions": "spring onion", "cilantro": "coriander",
  "coriander leaves": "coriander", "cilantro leaves": "coriander", "mint leaves": "mint", "parsley leaves": "parsley",
  "fresh mint": "mint", "fresh dill": "dill", "fresh thyme": "thyme", "egg whites": "egg white", "egg yolk": "egg yolks", "fresh coriander": "coriander", "minced beef": "minced beef", "ground beef": "minced beef",
  "beef mince": "minced beef", "plain flour": "flour", "all purpose flour": "flour", "all-purpose flour": "flour",
  "heavy cream": "double cream", "extra virgin olive oil": "olive oil", "bay leaves": "bay leaf", "lemons": "lemon", "limes": "lime",
  "parmesan cheese": "parmesan", "grated parmesan": "parmesan", "parmigiano-reggiano": "parmesan", "cheddar cheese": "cheddar",
  "tinned tomatos": "chopped tomatoes", "canned tomatoes": "chopped tomatoes", "tinned tomatoes": "chopped tomatoes",
  "fresh parsley": "parsley", "flat leaf parsley": "parsley", "fresh basil": "basil", "basil leaves": "basil", "fresh ginger": "ginger",
  "red peppers": "red pepper", "green peppers": "green pepper", "red bell pepper": "red pepper", "green bell pepper": "green pepper",
  "mushroom": "mushrooms", "courgette": "courgettes", "zucchini": "courgettes", "aubergines": "aubergine", "eggplant": "aubergine",
  "prawn": "prawns", "king prawns": "prawns", "shrimp": "prawns", "chilli": "red chilli", "chillies": "red chilli", "red chillies": "red chilli",
  "unsalted butter": "butter", "salted butter": "butter", "melted butter": "butter", "black pepper": "pepper", "ground black pepper": "pepper",
  "sea salt": "salt", "kosher salt": "salt", "salt and pepper": "salt", "sunflower oil": "vegetable oil", "oil": "vegetable oil",
  "lemon juice": "lemon", "lime juice": "lime", "juice of 1 lemon": "lemon", "greek yoghurt": "greek yogurt", "yoghurt": "yogurt",
};

const UNICODE_FRAC = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };

function normName(n) {
  let k = n.toLowerCase().trim().replace(/\s+/g, " ").replace(/^(freshly chopped|fresh|large|small|medium|chopped|finely chopped|free-range|organic|boneless|skinless) /, "");
  if (NAME_SYNONYMS[k]) return NAME_SYNONYMS[k];
  return k;
}

function aisleOf(key) {
  for (const [aisle, re] of AISLE_RULES) if (re.test(key)) return aisle;
  return "autres";
}

function parseNum(s) {
  return s.trim().split(/\s+/).reduce((t, part) => {
    if (part.includes("/")) { const [a, b] = part.split("/").map(Number); return t + (b ? a / b : 0); }
    return t + Number(part.replace(",", "."));
  }, 0);
}

// "1 (12 oz.)" -> {qty: 340, unit: "g"} ; "3 cups" -> {qty: 720, unit: "ml"} ; "2 large" -> {qty: 2, unit: "pc"}
function parseMeasure(raw, key) {
  if (!raw) return null;
  let m = raw.toLowerCase().trim();
  Object.entries(UNICODE_FRAC).forEach(([u, f]) => { m = m.replace(new RegExp("(\\d)?\\s*" + u, "g"), (_, d) => (d ? d + " " : "") + f); });

  // nombre x (poids) : "2 (400g) tins", "1 (12 oz.)"
  const paren = m.match(/^(\d+(?:\.\d+)?)?\s*\(\s*(\d+(?:\.\d+)?)\s*(g|oz|ml|kg)\.?\s*\)/);
  if (paren) {
    const count = paren[1] ? Number(paren[1]) : 1;
    const v = Number(paren[2]);
    const unit = paren[3];
    if (unit === "oz") return { qty: count * v * 28.35, unit: "g" };
    if (unit === "kg") return { qty: count * v * 1000, unit: "g" };
    return { qty: count * v, unit };
  }

  const juice = m.match(/^(?:zest and juice|juice\/zest|juice|zest) of (\d+(?:\/\d+)?|one|two|half)/);
  if (juice) return { qty: Math.max(1, { one: 1, two: 2, half: 0.5 }[juice[1]] || parseNum(juice[1])), unit: "pc" };
  if (/^(small |large )?bunch/.test(m)) return { qty: 1, unit: "botte" };
  if (/^(handful|sprigs?)/.test(m) && /(parsley|coriander|basil|mint|dill|chives|rosemary|thyme|sage|tarragon|herb)/.test(key)) return { qty: 1, unit: "botte" };
  if (/^(knob)/.test(m)) return { qty: 15, unit: "g" };

  const num = m.match(/^(\d+\/\d+|\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?)(?:\s*(?:-|to|–)\s*(\d+(?:[.,]\d+)?))?\s*(.*)$/);
  if (!num) return null;
  let qty = num[2] ? parseNum(num[2]) : parseNum(num[1]);
  const rest = num[3].trim();
  const unitRules = [
    [/^(kg|kilos?|kilograms?)\b/, 1000, "g"], [/^(g|gr|grams?|grammes?)\b/, 1, "g"],
    [/^(lbs?|pounds?)\b/, 454, "g"], [/^(oz|ounces?)\b/, 28.35, "g"],
    [/^(ml|millilit(re|er)s?)\b/, 1, "ml"], [/^(cl)\b/, 10, "ml"], [/^(l|lit(re|er)s?)\b/, 1000, "ml"],
    [/^(pints?)\b/, 568, "ml"], [/^(cups?)\b/, 240, "ml"],
    [/^(tbsp?s?|tbls?p?s?|tblsp|tablespoons?)\b/, 1, "cas"], [/^(tsp?s?|teaspoons?)\b/, 1, "cac"],
    [/^(tins?|cans?)\b/, 1, "boite"], [/^(bunch(es)?)\b/, 1, "botte"], [/^(slices?)\b/, 1, "tranche"],
    [/^(cloves?|gousses?)\b/, 1, "pc"],
    [/^(c\. ?à ?soupe|c\. ?à ?s\.?|cuill?(è|e)res? à soupe|cuiller(é|e)es? à soupe|grosses? cuill?(è|e)res? à soupe|cs)(?=\s|$)/, 1, "cas"],
    [/^(c\. ?à ?caf(é|e)|c\. ?à ?c\.?|cuill?(è|e)res? à caf(é|e)|cuiller(é|e)es? à caf(é|e)|cc)(?=\s|$)/, 1, "cac"],
    [/^(dl)\b/, 100, "ml"], [/^(verres?)(?=\s|$)/, 200, "ml"], [/^(tranches?)(?=\s|$)/, 1, "tranche"],
    [/^(bo(î|i)tes?)(?=\s|$)/, 1, "boite"], [/^(bottes?|bouquets?)(?=\s|$)/, 1, "botte"],
    [/^(sachets?|petits? pots?|pots?)(?=\s|$)/, 1, "paquet"], [/^(pinc(é|e)es?)(?=\s|$)/, 0, "skip"], [/^(tubs?|pots?|cartons?|packs?|packets?|jars?|bags?|box(es)?|sachets?)\b/, 1, "paquet"],
  ];
  for (const [re, mult, unit] of unitRules) {
    if (re.test(rest)) {
      if (unit === "skip") return null;
      // une tasse d'un ingrédient sec : estimation en grammes
      if (unit === "ml" && /^cups?/.test(rest) && !/(milk|stock|broth|water|cream|juice|sauce|oil|wine|yogh?urt|passata)/.test(key)) {
        const gPerCup = /rice|quinoa|lentil|couscous/.test(key) ? 185 : /flour/.test(key) ? 125 : /sugar/.test(key) ? 200 : /cheese|parmesan|cheddar/.test(key) ? 100 : /spinach|lettuce|basil|coriander|parsley|herb/.test(key) ? 30 : 150;
        return { qty: qty * gPerCup, unit: "g" };
      }
      return { qty: qty * mult, unit };
    }
  }
  if (/^\d/.test(m)) {
    // "200g" collé
    const glued = m.match(/^(\d+(?:\.\d+)?)(g|kg|ml|l)\b/);
    if (glued) return { qty: Number(glued[1]) * (glued[2] === "kg" || glued[2] === "l" ? 1000 : 1), unit: glued[2] === "kg" ? "g" : glued[2] === "l" ? "ml" : glued[2] };
  }
  return { qty, unit: "pc" };
}

function roundShop(qty, unit) {
  if (unit === "g" || unit === "ml") {
    if (qty >= 1000) return { text: (Math.ceil(qty / 100) / 10).toString().replace(".", ",") + (unit === "g" ? " kg" : " L") };
    const step = qty > 200 ? 50 : qty > 50 ? 10 : 5;
    return { text: Math.max(step, Math.ceil(qty / step) * step) + " " + unit };
  }
  const n = unit === "pc" || unit === "boite" || unit === "botte" || unit === "tranche" || unit === "paquet" ? Math.ceil(qty - 0.05) : Math.ceil(qty * 2) / 2;
  const v = String(Math.max(unit === "cas" || unit === "cac" ? 0.5 : 1, n)).replace(".", ",");
  const label = { pc: "", cas: " c. à s.", cac: " c. à c.", boite: " boîte" + (n > 1 ? "s" : ""), botte: " botte" + (n > 1 ? "s" : ""), tranche: " tranche" + (n > 1 ? "s" : ""), paquet: " paquet" + (n > 1 ? "s" : "") }[unit];
  return { text: v + label };
}

// meals = [{ meal, slots: ["Lundi soir", ...] }], portions = portions du foyer par repas
// Poids moyen d'une pièce (g), pour comparer "2 blancs de poulet" et "500 g de poulet"
const PIECE_WEIGHTS = [
  [/garlic/, 5], [/chill?i|jalape|habanero|scotch bonnet|bird.?s eye|serrano|cayenne pepper/, 15], [/spring onion|scallion|green onion/, 20], [/ginger/, 30],
  [/chicken breast/, 150], [/chicken (thigh|leg|drumstick)/, 120], [/chicken/, 200], [/egg yolk|egg white/, 30], [/\beggs?\b/, 60],
  [/courgette|zucchini/, 200], [/aubergine|eggplant/, 250], [/sweet potato/, 250], [/potato/, 150], [/red onion|onion/, 150],
  [/shallot/, 30], [/tomato/, 120], [/carrot/, 100], [/pepper/, 150], [/leek/, 200], [/broccoli/, 350], [/cauliflower/, 600],
  [/avocado/, 180], [/cucumber/, 300], [/lemon|lime/, 100], [/apple/, 150], [/mushroom/, 20], [/steak|pork chop|chops?/, 180],
  [/sausage/, 70], [/salmon|cod|fillet/, 130], [/mozzarella/, 125], [/celery/, 40],
  [/banana/, 120], [/pear/, 170], [/orange/, 200], [/peach|nectarine/, 150], [/mango/, 300], [/pineapple/, 1200],
  [/lettuce|salad/, 300], [/cabbage/, 900], [/fennel/, 250], [/beetroot/, 150], [/turnip/, 150], [/parsnip/, 150],
  [/squash|pumpkin/, 1000], [/corn/, 250], [/bacon|pancetta/, 25], [/ham/, 40], [/tortilla|wrap/, 60],
  [/pitta|pita|naan/, 80], [/baguette/, 250], [/bread roll|bun/, 60], [/burrata/, 125], [/feta/, 200], [/camembert/, 250],
  [/asparagus/, 20], [/radish/, 15], [/artichoke/, 300], [/spring roll|wonton/, 20], [/kiwi/, 80], [/apricot/, 40], [/plum/, 60], [/fig\b/, 50], [/date\b/, 10], [/\bolives?\b(?!\s*oil)/, 4],
  [/lamb chop/, 90], [/duck breast/, 300], [/prawn|shrimp/, 15], [/scallop/, 25],
];
const LIQUID = /(milk|cream|stock|broth|juice|passata|yogh?urt|wine|oil|sauce|coconut)/;

function pieceWeight(key) {
  const hit = PIECE_WEIGHTS.find(([re]) => re.test(key));
  return hit ? hit[1] : null;
}

// " (≈ 300 g)" pour une quantité à l'unité (pièces, boîtes), "" si on ne connaît pas le poids
function gramsHint(key, unit, n) {
  const w = unit === "pc" ? pieceWeight(key) : unit === "boite" ? 400 : null;
  if (!w || !(n > 0)) return "";
  const g = n * w;
  return ` (≈ ${g >= 1000 ? String(Math.round(g / 100) / 10).replace(".", ",") + " kg" : (g < 50 ? Math.max(5, Math.round(g / 5) * 5) : Math.round(g / 10) * 10) + " g"})`;
}

// Recette : ajoute l'équivalent en grammes quand la quantité est à l'unité
function measureWithGrams(enName, measure, shown) {
  try {
    if (!shown || /≈/.test(shown) || /\d\s*(g|kg|ml|cl|L)\b/.test(shown) || /juice|zest|jus|zeste/i.test(measure + " " + enName)) return shown;
    const key = normName(enName);
    const p = parseMeasure(measure, key);
    if (!p || !isFinite(p.qty) || p.qty <= 0) return shown;
    return shown + gramsHint(key, p.unit, p.qty);
  } catch (e) { return shown; }
}

// Convertit une quantité d'une unité à l'autre quand c'est raisonnable, sinon null
function convertQty(q, from, to, key) {
  if (from === to) return q;
  const mass = (u) => u === "g" || u === "ml";
  if (mass(from) && mass(to)) return LIQUID.test(key) || from === to ? q : null;
  const spoon = { cas: 15, cac: 5 };
  if (spoon[from] && mass(to)) return q * spoon[from];
  if (mass(from) && spoon[to]) return q / spoon[to];
  if (spoon[from] && spoon[to]) return (q * spoon[from]) / spoon[to];
  if (from === "boite" && mass(to)) return q * 400;
  if (mass(from) && to === "boite") return q / 400;
  const w = pieceWeight(key);
  if (!w) return null;
  if (from === "pc" && mass(to)) return q * w;
  if (mass(from) && to === "pc") return q / w;
  return null;
}

// fridge = [{ label, re, qty, unit }] (voir fridgeMatcher dans menus.js)
function buildShoppingList(meals, portions, fridge = []) {
  const items = {};
  meals.forEach(({ meal, slots }) => {
    const factor = (portions / (meal.servings || RECIPE_SERVINGS)) * slots.length;
    meal.ing.forEach(([name, measure], idx) => {
      const frName = meal.ingFr && meal.ingFr[idx] ? meal.ingFr[idx][0] : null;
      const key = normName(name);
      const aisle = aisleOf(key);
      if (aisle === "ignore") return;
      if (!items[key]) items[key] = { key, name, aisle, qty: {}, unknown: false, recipes: new Set() };
      const it = items[key];
      if (frName && !it.frName) it.frName = frName;
      it.recipes.add(meal.id);
      const p = parseMeasure(measure, key);
      if (!p || !isFinite(p.qty) || p.qty <= 0) { it.unknown = true; return; }
      it.qty[p.unit] = (it.qty[p.unit] || 0) + p.qty * factor;
    });
  });
  // Retire ce qu'il reste dans le frigo
  const left = fridge.map((f) => (f.qty == null ? Infinity : f.qty));
  Object.values(items).forEach((it) => {
    const idx = fridge.findIndex((f) => f.re.test(it.key) || f.re.test(it.name.toLowerCase()));
    if (idx < 0) return;
    const f = fridge[idx];
    if (left[idx] <= 0) return; // déjà utilisé par un autre article
    it.fridgeLabel = f.label;
    if (f.qty == null) { it.qty = {}; it.unknown = false; it.covered = true; return; }
    let usedTotal = 0;
    let convertible = false;
    for (const u of Object.keys(it.qty)) {
      if (left[idx] <= 0) break;
      const leftInU = convertQty(left[idx], f.unit, u, it.key);
      if (leftInU == null) continue;
      convertible = true;
      const used = Math.min(it.qty[u], leftInU);
      it.qty[u] -= used;
      const usedInF = convertQty(used, u, f.unit, it.key);
      left[idx] -= usedInF;
      usedTotal += usedInF;
      if (it.qty[u] < 0.01) delete it.qty[u];
    }
    if (usedTotal > 0) it.fromFridge = roundShop(usedTotal, f.unit).text;
    if (!convertible) it.fridgeNote = roundShop(left[idx], f.unit).text;
    if (!Object.keys(it.qty).length && !it.unknown) it.covered = true;
  });

  return Object.values(items).map((it) => {
    // au placard, seules les quantités en poids/volume sont utiles ; ailleurs, on ignore les "1" sans unité
    // pour les produits non comptables (huile, crème, vin…)
    const uncountable = /\b(oil|cream|milk|wine|stock|broth|sauce|vinegar|yogh?urt|butter|flour|sugar|honey|cheese|parmesan)\b/.test(it.key);
    const entries = Object.entries(it.qty).filter(([u]) => {
      if (it.aisle === "placard") return u === "g" || u === "ml";
      if (u === "pc" && uncountable) return Object.keys(it.qty).length === 1 ? false : false;
      return true;
    });
    const parts = entries.map(([u, q]) => {
      let { text } = roundShop(q, u);
      if (u === "pc" && it.key === "garlic") text += " gousse" + (Math.ceil(q) > 1 ? "s" : "");
      // à l'unité : on ajoute l'équivalent en grammes
      text += gramsHint(it.key, u, Math.max(1, Math.ceil(q - 0.05)));
      return text;
    });
    if (it.covered) return { ...it, aisle: "frigo", recipes: [...it.recipes], qtyText: "" };
    return { ...it, recipes: [...it.recipes], qtyText: parts.join(" + ") || (it.aisle === "placard" ? "" : "selon recette") };
  });
}

if (typeof module !== "undefined") {
  module.exports = { measureWithGrams, convertQty, buildShoppingList, parseMeasure, aisleOf, normName, roundShop };
}
