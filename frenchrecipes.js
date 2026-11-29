// Recettes en français : « Livre de cuisine » de Wikibooks (contenu libre, CC BY-SA).
// Les pages sont lues via l'API MediaWiki (CORS autorisé), analysées puis converties
// au même format que les recettes TheMealDB pour passer dans le même moteur.

const WB_API = "https://fr.wikibooks.org/w/api.php";
const WB_CACHE = "menus-fr-catalog-v1";
const WB_CATEGORIES = [
  "Plat principal", "Viande", "Poissons", "Pâtes alimentaires", "Soupes", "Recettes de ragoût",
  "Recettes de pizzas", "Fondues", "Galettes", "Salades",
];

// Aliment français -> clé anglaise utilisée par le moteur (régimes, goûts, rayons…)
// L'ordre compte : le plus précis d'abord.
const FR_ING = [
  ["bouillon|fond de volaille|fond de veau|fond blanc|cube", "stock"], ["vin de riz|mirin|sake|sake", "rice wine"],
  ["beurre d.arachide|beurre de cacahuetes?", "peanut butter"], ["sauce soja|sauce soya", "soy sauce"], ["pousses? de soja|germes? de soja", "bean sprouts"],
  ["sauce (au )?piment|sauce piquante", "hot sauce"],
  ["pomme de terre|pommes de terre|patate(?! douce)", "potato"], ["patate douce", "sweet potato"],
  ["haricots? verts?", "green beans"], ["haricots? rouges?", "kidney beans"], ["haricots?|flageolets?|lingots?", "beans"],
  ["boeuf hache|viande hachee|steak hache", "minced beef"], ["boeuf|bavette|steak|entrecote|rumsteck|paleron|macreuse|joue de boeuf", "beef"],
  ["veau", "veal"], ["merguez", "merguez lamb"], ["lardons?", "bacon"], ["jambon", "ham"],
  ["saucisses?|saucisson|chorizo|andouillettes?|andouilles?|boudin", "sausages"],
  ["porc|lard|couennes?|jarret|echine|filet mignon|cote de porc|poitrine", "pork"],
  ["poulet|volaille|coq|chapon|pintade", "chicken"], ["dinde", "turkey"], ["canard|magret|confit de canard", "duck"],
  ["agneau|mouton|gigot", "lamb"], ["lapin", "rabbit"], ["escargots?", "snails"], ["chevre frais|fromage de chevre|chevre", "goats cheese"],
  ["saumon", "salmon"], ["thon", "tuna"], ["cabillaud|morue|colin|merlu|lieu|aiglefin|eglefin", "cod"],
  ["crevettes?|gambas|langoustines?", "prawns"], ["moules?", "mussels"], ["calamars?|encornets?|seiche|poulpe", "squid"],
  ["sardines?", "sardines"], ["maquereaux?", "mackerel"], ["poissons?|truite|dorade|bar|sole|lotte|tilapia", "fish"],
  ["jaunes? d.oeufs?", "egg yolks"], ["blancs? d.oeufs?", "egg white"], ["oeufs?", "egg"],
  ["lait de coco|creme de coco", "coconut milk"], ["noix de coco", "coconut"], ["lait", "milk"],
  ["creme fraiche|creme", "double cream"], ["beurre", "butter"],
  ["mozzarella", "mozzarella"], ["parmesan", "parmesan"], ["feta", "feta"],
  ["fromage|gruyere|emmental|comte|roquefort|bleu|reblochon|raclette|cantal|mimolette|cheddar|ricotta|mascarpone|morbier|tomme|camembert|brie", "cheese"],
  ["yaourt|yogourt", "yogurt"], ["farine", "flour"], ["pate brisee|pate feuilletee|pate sablee|pate a pizza|pate a pain", "pastry"],
  ["pates|spaghettis?|lasagnes?|tagliatelles?|macaronis?|nouilles|penne|coquillettes|raviolis?|gnocchis?", "pasta"],
  ["riz", "rice"], ["semoule|couscous", "couscous"], ["boulgour", "bulgur"], ["quinoa", "quinoa"],
  ["lentilles?", "lentils"], ["pois chiches?", "chickpeas"], ["petits? pois", "peas"],
  ["chapelure", "breadcrumbs"], ["pain|baguette|croutons?|tortillas?", "bread"],
  ["tomates? cerises?", "cherry tomatoes"], ["coulis de tomates?|concentre de tomates?|puree de tomates?", "tomato puree"], ["tomates?", "tomato"],
  ["courgettes?", "courgettes"], ["aubergines?", "aubergine"], ["poivrons?", "red pepper"], ["carottes?", "carrot"],
  ["champignons?|morilles?|cepes?|girolles?|pleurotes?", "mushrooms"], ["epinards?", "spinach"], ["brocolis?", "broccoli"],
  ["chou-fleur|chou fleur", "cauliflower"], ["choux?", "cabbage"], ["poireaux?", "leek"], ["celeri", "celery"],
  ["navets?", "turnips"], ["potirons?|courges?|potimarron|butternut", "squash"], ["concombres?", "cucumber"],
  ["salade|laitue|mache|roquette", "lettuce"], ["avocats?", "avocado"], ["mais", "corn"], ["igname", "yam"],
  ["banane plantain|bananes plantains|plantain", "plantain"], ["manioc", "cassava"], ["gombos?", "okra"],
  ["echalotes?", "shallots"], ["oignons?", "onion"], ["ail", "garlic"], ["gingembre", "ginger"],
  ["citron vert", "lime"], ["citrons?", "lemon"], ["oranges?", "orange"], ["pommes?", "apple"],
  ["coriandre", "coriander"], ["persil", "parsley"], ["basilic", "basil"], ["thym", "thyme"], ["laurier", "bay leaf"],
  ["romarin", "rosemary"], ["ciboulette", "chives"], ["menthe", "mint"], ["aneth", "dill"], ["estragon", "tarragon"],
  ["piments?|harissa|tabasco", "chilli"], ["cumin", "cumin"], ["curry", "curry powder"], ["paprika", "paprika"],
  ["muscade", "nutmeg"], ["cannelle", "cinnamon"], ["safran", "saffron"], ["clous? de girofle", "cloves"],
  ["sucre", "sugar"], ["sel", "salt"], ["poivre", "pepper"], ["huile d.olive", "olive oil"], ["huile", "vegetable oil"],
  ["vinaigre", "vinegar"], ["moutarde", "mustard"], ["sauce soja", "soy sauce"], ["miel", "honey"],
  ["vin blanc", "white wine"], ["vin rouge", "red wine"], ["vin", "wine"], ["bieres?", "beer"], ["cidre", "cider"], ["cognac|armagnac|calvados|rhum", "brandy"],
  ["amandes?", "almonds"], ["noix|noisettes?|cacahuetes?|arachides?|pistaches?|pignons?", "nuts"],
  ["bouillon|fond de volaille|fond de veau", "stock"], ["olives?", "olives"], ["capres", "capers"], ["tofu", "tofu"], ["eau", "water"],
].map(([fr, en]) => [new RegExp("(^|[^a-z])(" + fr + ")([^a-z]|$)"), en]);

const NUM_WORDS = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, demi: 0.5, "demie": 0.5 };

function wbNorm(s) {
  return String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");
}

// Nettoie le wikitexte d'une ligne
function wbClean(line) {
  let s = line;
  s = s.replace(/<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/g, "");
  s = s.replace(/\[\[(?:Fichier|File|Image):[^\]]*\]\]/gi, "");
  // {{i|ingrédient|affiché}} et autres modèles : on garde le dernier paramètre « lisible »
  for (let k = 0; k < 3; k++) {
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, inner) => {
      const parts = inner.split("|").map((x) => x.trim());
      const name = parts.shift().toLowerCase();
      const params = parts.filter((x) => x && !x.includes("="));
      if (!params.length) return "";
      if (name === "i" || name === "ingrédient") return params[params.length - 1];
      return params[params.length - 1];
    });
  }
  s = s.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/\[\[([^\]]*)\]\]/g, (_, x) => x.replace(/^.*\//, ""));
  s = s.replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, "$1").replace(/\[https?:\/\/\S+\]/g, "");
  s = s.replace(/'''?/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return s;
}

// Clé anglaise d'un ingrédient (pour le moteur), à partir de {{i|…}} si présent, sinon du texte
function wbIngredientKey(raw, cleaned) {
  const tpl = raw.match(/\{\{\s*i\s*\|([^}]*)\}\}/i);
  let base = cleaned;
  if (tpl) {
    const p = tpl[1].split("|").map((x) => x.trim()).filter((x) => x && !x.includes("="));
    if (p.length) base = p[0] + " " + cleaned;
  }
  const n = wbNorm(base);
  for (const [re, en] of FR_ING) if (re.test(n)) return en;
  return null;
}

const FR_UNIT = "kg|kilos?|g|gr|grammes?|mg|cl|ml|dl|l|litres?|c\\.? ?à ?soupe|c\\.? ?à ?caf(?:é|e)|c\\.? ?à ?s\\.?|c\\.? ?à ?c\\.?|cuill?(?:è|e)res? (?:à|a) (?:soupe|café|cafe)|cuiller(?:é|e)es? (?:à|a) (?:soupe|café|cafe)|grosses? cuill?(?:è|e)res? (?:à|a) soupe|cs|cc|pincées?|gousses?|tranches?|verres?|bottes?|boîtes?|boites?|sachets?|brins?|feuilles?|morceaux?|tasses?|bols?|pots?|petits? pots?|poignées?|filets?|branches?|tiges?|bouquets?|têtes?";
const QTY_RE = new RegExp("^(?:environ |env\\. |à peu près )?((?:\\d+(?:[.,]\\d+)?(?: ?(?:/|à|-|–) ?\\d+(?:[.,]\\d+)?)?|½|¼|¾|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|demie?)(?:\\s+(?:et )?demie?)?)\\s*(?:(" + FR_UNIT + ")(?=[\\s,.;:)]|$)\\.?\\s*)?(?:grosses?|petites?|belles?|bonnes?)?\\s*(?:de |d'|d’|du |des )?(.*)$", "i");

// "500 g de farine" -> { measure: "500 g", name: "farine" }
function wbParseQty(text) {
  const t = text.replace(/^[-–•]\s*/, "").replace(/[,;.]\s*$/, "").trim();
  const m = t.match(QTY_RE);
  if (!m) return { measure: "", name: t };
  let q = m[1].toLowerCase().replace("½", "1/2").replace("¼", "1/4").replace("¾", "3/4");
  q = q.replace(/\b(une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|demie?)\b/g, (w) => NUM_WORDS[w]);
  q = q.replace(/(\d)\s*(?:à|-|–)\s*(\d)/, "$1-$2").replace(",", ".");
  const unit = (m[2] || "").toLowerCase();
  let measure = q;
  if (unit) measure += " " + unit;
  return { measure: measure.trim(), name: (m[3] || "").trim() };
}

// Sections "Ingrédients" et "Préparation" d'un wikitexte
function wbSections(text) {
  const lines = text.replace(/\r/g, "").split("\n");
  let mode = null, ingDone = false, prepDone = false;
  const ing = [], steps = [];
  let servings = null;
  for (const line of lines) {
    const h = line.match(/^(=+)\s*(.*?)\s*=+\s*$/);
    if (h) {
      const title = wbNorm(h[2]);
      if (/ingredient/.test(title)) mode = ing.length ? (ingDone = true, null) : "ing";
      else if (/prepar|realisation|recette|etapes|methode|cuisson/.test(title) && !/^exemple/.test(title)) mode = steps.length ? (prepDone = true, null) : "prep";
      else if (mode) { if (mode === "ing" && ing.length) ingDone = true; if (mode === "prep" && steps.length) prepDone = true; mode = null; }
      continue;
    }
    const sv = line.match(/pour\s+(\d+)\s*(?:à\s*\d+\s*)?(?:personnes?|pers\.?|parts?|convives)/i);
    if (sv && !servings) servings = Number(sv[1]);
    if (/^\s*\[\[(Catégorie|Category):/i.test(line) || /^<gallery|^\{\|/.test(line.trim())) { if (/^<gallery|^\{\|/.test(line.trim())) mode = null; continue; }
    const li = line.match(/^\s*([*#]+)\s*(.*)$/);
    if (mode === "ing" && !ingDone && li) ing.push(li[2]);
    else if (mode === "prep" && !prepDone && (li || line.trim())) {
      const txt = li ? li[2] : line;
      if (wbClean(txt).length > 2) steps.push(txt);
    }
  }
  // pas de titres : puces = ingrédients, numéros = étapes
  if (!ing.length) lines.forEach((l) => { const m = l.match(/^\s*\*\s*(.*)$/); if (m) ing.push(m[1]); });
  if (!steps.length) lines.forEach((l) => { const m = l.match(/^\s*#\s*(.*)$/); if (m) steps.push(m[1]); });
  return { ing, steps, servings };
}

function wbImage(text) {
  const m = text.match(/\[\[(?:Fichier|File|Image)\s*:\s*([^|\]]+)/i) || text.match(/(?:photo|image)\s*=\s*(?:\[\[(?:Fichier|File|Image):)?([^|\]}\n]+\.(?:jpe?g|png|webp|gif))/i);
  if (!m) return "";
  const file = m[1].trim().replace(/ /g, "_");
  return "https://fr.wikibooks.org/wiki/Special:FilePath/" + encodeURIComponent(file) + "?width=320";
}

// Page Wikibooks -> recette au format de l'appli
function wbToMeal(page) {
  const text = page.text || "";
  const title = page.title.replace(/^Livre de cuisine\//, "");
  if (/^(Catégorie|Spécial)/.test(page.title)) return null;
  const { ing, steps, servings } = wbSections(text);
  const items = [];
  ing.forEach((raw) => {
    // une ligne "sel, poivre, thym" = plusieurs ingrédients sans quantité
    const cleaned = wbClean(raw);
    if (!cleaned || /^pour\s+\d+/i.test(cleaned) || cleaned.length > 160) return;
    const parts = /^[^\d]*,/.test(cleaned) && !/\d/.test(cleaned) && !/[()«»]/.test(cleaned) ? cleaned.split(/\s*,\s*|\s+et\s+/) : [cleaned];
    parts.forEach((p) => {
      if (!p.trim()) return;
      const { measure, name } = wbParseQty(p);
      const fr = name.replace(/^(du|de la|de l'|de l’|des|de|d'|d’)\s*/i, "").replace(/\s*\(.*?\)\s*/g, " ")
        .replace(/\s+(coupée?s?|émincée?s?|hachée?s?|râpée?s?|en dés|en morceaux|finement|menu|épluchée?s?|pelée?s?)\b.*$/i, "").replace(/\s*\(.*$/, "").trim() || name;
      const key = wbIngredientKey(raw.includes(p) ? raw : p, p) || wbNorm(fr).slice(0, 40);
      const frClean = fr.replace(/[\s,;:.]+$/, "");
      items.push({ key, measure: measure.replace(/^c\.? ?à ?soupe$/i, "c. à s.").replace(/(\d) c\.? ?à ?soupe/i, "$1 c. à s.").replace(/(\d) c\.? ?à ?caf(é|e)/i, "$1 c. à c."), fr: frClean.charAt(0).toUpperCase() + frClean.slice(1) });
    });
  });
  const instr = steps.map(wbClean).filter((x) => x.length > 2).join("\n");
  if (items.length < 2 || instr.length < 40) return null;

  const keys = items.map((x) => x.key).join(" | ");
  const cat = /\b(beef|minced beef|veal)\b/.test(keys) ? "Beef"
    : /\b(chicken|turkey|duck)\b/.test(keys) ? "Chicken"
    : /\b(lamb|merguez)\b/.test(keys) ? "Lamb"
    : /\b(pork|bacon|ham|sausages)\b/.test(keys) ? "Pork"
    : /\b(salmon|tuna|cod|prawns|mussels|squid|fish|sardines|mackerel)\b/.test(keys) ? "Seafood"
    : /\b(rabbit|snails)\b/.test(keys) ? "Miscellaneous"
    : "Vegetarian";
  return {
    id: "wb" + page.pageid,
    lang: "fr",
    name: title,
    cat,
    country: "",
    thumb: wbImage(text),
    instr,
    source: "https://fr.wikibooks.org/wiki/" + encodeURIComponent(page.title.replace(/ /g, "_")),
    youtube: "",
    tags: "",
    servings: servings && servings > 0 && servings <= 20 ? servings : 4,
    ing: items.map((x) => [x.key, x.measure]),
    ingFr: items.map((x) => [x.fr, x.measure]),
  };
}

async function wbFetchCategory(cat) {
  const pages = [];
  let cont = null;
  for (let guard = 0; guard < 10; guard++) {
    const params = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", origin: "*",
      generator: "categorymembers", gcmtitle: "Catégorie:" + cat, gcmnamespace: "0", gcmlimit: "50",
      prop: "revisions", rvprop: "content", rvslots: "main",
    });
    if (cont) Object.entries(cont).forEach(([k, v]) => params.set(k, v));
    const res = await fetch(WB_API + "?" + params);
    if (!res.ok) throw new Error("Wikibooks " + res.status);
    const data = await res.json();
    ((data.query && data.query.pages) || []).forEach((p) => {
      const rev = p.revisions && p.revisions[0];
      const text = rev && (rev.slots ? rev.slots.main.content : rev.content);
      if (text) pages.push({ pageid: p.pageid, title: p.title, text });
    });
    if (!data.continue) break;
    cont = data.continue;
  }
  return pages;
}

async function fetchFrenchCatalog(onProgress) {
  try {
    const raw = localStorage.getItem(WB_CACHE);
    if (raw) {
      const c = JSON.parse(raw);
      if (Date.now() - c.ts < 7 * 24 * 3600 * 1000 && c.meals && c.meals.length) return c.meals;
    }
  } catch (e) { /* cache indisponible */ }
  const seen = new Set();
  const meals = [];
  let done = 0;
  for (const cat of WB_CATEGORIES) {
    try {
      const pages = await wbFetchCategory(cat);
      pages.forEach((p) => {
        if (seen.has(p.pageid)) return;
        seen.add(p.pageid);
        const m = wbToMeal(p);
        if (m) meals.push(m);
      });
    } catch (e) { /* catégorie indisponible : on continue */ }
    done++;
    if (onProgress) onProgress(done, WB_CATEGORIES.length);
  }
  if (meals.length) {
    try { localStorage.setItem(WB_CACHE, JSON.stringify({ ts: Date.now(), meals })); } catch (e) { /* trop gros */ }
  }
  return meals;
}

if (typeof module !== "undefined") module.exports = { wbToMeal, wbParseQty, wbClean, wbSections, wbIngredientKey };
