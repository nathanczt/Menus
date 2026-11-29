// Moteur de menus : recherche des recettes sur TheMealDB (https://www.themealdb.com)
// puis sélection selon le foyer, le planning, le magasin et les goûts.

const MEALDB = "https://www.themealdb.com/api/json/v1/1";
const CATALOG_KEY = "menus-catalog-v2";
const CATALOG_TTL = 7 * 24 * 3600 * 1000; // une semaine
const TR_KEY = "menus-translations-v1";

// Catégories TheMealDB considérées comme des plats principaux
const MAIN_CATEGORIES = ["Beef", "Chicken", "Seafood", "Pork", "Lamb", "Goat", "Vegetarian", "Vegan", "Pasta", "Miscellaneous"];

// ---------- Correspondances français -> ingrédients anglais (regex) ----------
const INGREDIENT_PATTERNS = {
  "Poulet": /\bchicken\b(?! stock| broth| bouillon| powder| seasoning| cube| gravy| livers?)/,
  "Bœuf": /\b(beef|steak|brisket|minced beef|ground beef|sirloin|oxtail)\b(?! stock)/,
  "Porc": /\b(pork|bacon|ham|chorizo|pancetta|prosciutto|lardons?|gammon|salami|pepperoni)\b/,
  "Agneau": /\b(lamb|mutton)\b/,
  "Dinde": /\bturkey\b/,
  "Saumon": /\bsalmon\b/,
  "Thon": /\btuna\b/,
  "Cabillaud": /\b(cod|white fish)\b/,
  "Crevettes": /\b(prawns?|shrimps?|king prawns?)\b/,
  "Œufs": /\beggs?\b|egg yolks?|egg whites?/,
  "Tomates": /\btomato(es)?\b|tinned tomatos|passata/,
  "Courgettes": /\b(courgettes?|zucchini)\b/,
  "Aubergines": /\b(aubergines?|eggplants?)\b/,
  "Brocoli": /\bbroccoli\b/,
  "Épinards": /\bspinach\b/,
  "Carottes": /\bcarrots?\b/,
  "Poivrons": /\b(red|green|yellow|orange|bell) peppers?\b|\bpeppers\b/,
  "Champignons": /\bmushrooms?\b/,
  "Haricots verts": /\bgreen beans?\b/,
  "Chou-fleur": /\bcauliflower\b/,
  "Poireaux": /\bleeks?\b/,
  "Avocat": /\bavocados?\b/,
  "Pâtes": /\b(pasta|spaghetti|penne|linguine|tagliatelle|macaroni|lasagne|lasagna|fettuccine|rigatoni|fusilli|farfalle|orzo|tortellini|ravioli)\b/,
  "Riz": /\brice\b(?! vinegar| wine| flour)/,
  "Pommes de terre": /(?<!sweet )\bpotato(es)?\b/,
  "Quinoa": /\bquinoa\b/,
  "Semoule": /\bcouscous\b|\bsemolina\b/,
  "Lentilles": /\blentils?\b/,
  "Pois chiches": /\bchickpeas?\b/,
  "Patate douce": /\bsweet potato(es)?\b/,
  "Fromage": /\b(cheese|cheddar|parmesan|parmigiano|gruy[eè]re|feta|halloumi|brie|emmental|pecorino|ricotta|gorgonzola|stilton|comt[eé])\b/,
  "Yaourt": /\b(yogh?urt)\b/,
  "Crème fraîche": /\b(cream|creme fraiche|crème fraîche)\b(?! cheese)/,
  "Mozzarella": /\bmozzarella\b/,
  "Chèvre": /\bgoats? cheese\b/,
  "Lait": /(?<!coconut |almond |oat |soy |condensed )\bmilk\b/,
  "Tofu": /\btofu\b/,
  "Oignon": /\bonions?\b/,
  "Ail": /\bgarlic\b/,
  "Coriandre": /\b(coriander|cilantro)\b/,
  "Épicé / piment": /\b(chill?i|chili|cayenne|scotch bonnet|jalape[nñ]o|chipotle|sriracha|harissa|hot sauce)\b/,
  "Olives": /\bolives?\b(?! oil)/,
};

const RE = {
  meat: /\b(chicken|beef|steak|brisket|mince|minced|pork|bacon|ham|chorizo|pancetta|prosciutto|lardons?|gammon|salami|pepperoni|sausages?|lamb|mutton|turkey|duck|veal|venison|goat meat|oxtail|liver|kidney|gelatine?|suet|lard|rabbit|snails|merguez)\b/,
  fish: /\b(salmon|tuna|cod|haddock|mackerel|sardines?|anchov(y|ies)|trout|tilapia|monkfish|sea bass|white fish|fish|prawns?|shrimps?|crab|lobster|mussels?|clams?|scallops?|squid|octopus|oysters?|crayfish|langoustines?)\b/,
  seafood: /\b(prawns?|shrimps?|crab|lobster|mussels?|clams?|scallops?|squid|octopus|oysters?|oyster sauce|crayfish|langoustines?)\b/,
  pork: /\b(pork|bacon|ham|chorizo|pancetta|prosciutto|lardons?|gammon|salami|pepperoni|sausages?|lard)\b/,
  alcohol: /\b(wine|beer|ale|stout|brandy|cognac|rum|sherry|vodka|whisky|whiskey|port|marsala|cider|sake|mirin|kirsch)\b(?! vinegar)/,
  dairy: /(?<!coconut |almond |oat |soy |peanut )\b(milk|butter|cream|cheese|cheddar|parmesan|feta|halloumi|mozzarella|ricotta|yogh?urt|creme fraiche|ghee|brie|gruy[eè]re|emmental|pecorino|mascarpone|buttermilk|condensed milk)\b/,
  egg: /\beggs?\b|egg yolks?|egg whites?/,
  honey: /\bhoney\b/,
  gluten: /\b(flour|bread|breadcrumbs|pasta|spaghetti|penne|linguine|tagliatelle|macaroni|lasagne|lasagna|fettuccine|noodles|couscous|bulgur|barley|semolina|soy sauce|pastry|tortillas?|pitta|pita|naan|wheat|beer|biscuits?|crackers?|rigatoni|fusilli|orzo|ravioli|tortellini|baguette|brioche|croutons?|panko|seitan)\b/,
  glutenOk: /\b(rice flour|corn ?flour|cornstarch|gluten[- ]free|rice noodles|tamari)\b/,
  nuts: /\b(almonds?|walnuts?|cashews?|hazelnuts?|pecans?|pistachios?|peanuts?|peanut butter|pine nuts?|macadamias?|nuts?)\b/,
  spicy: /\b(chill?i|chili|cayenne|scotch bonnet|jalape[nñ]o|chipotle|sriracha|harissa|hot sauce|chilli flakes|chilli powder)\b/,
  veg: /\b(tomato|courgette|zucchini|aubergine|eggplant|broccoli|spinach|carrot|pepper|mushroom|green beans?|cauliflower|leek|avocado|cabbage|kale|peas|lettuce|cucumber|celery|asparagus|beetroot|squash|pumpkin|sweet potato|onion|lentil|chickpea|beans|chard|fennel|rocket|watercress|pak choi|bok choy)/,
};

const HEAVY = [
  [/(?<!peanut )\bbutter\b/, 1], [/\b(double|heavy|whipping|single|sour) cream\b|\bcream\b/, 1],
  [/\b(cheese|cheddar|parmesan|gruy[eè]re|mozzarella|brie|emmental|mascarpone|halloumi)\b/, 1],
  [/\b(bacon|sausages?|chorizo|pancetta|salami|pepperoni|lard|suet)\b/, 1], [/\bsugar\b/, 0.5],
  [/\bmayonnaise\b/, 1], [/\bpastry\b/, 1.5], [/\bbreadcrumbs|panko\b/, 0.5], [/\b(chips|fries)\b/, 1.5],
  [/\bchocolate\b/, 1], [/\bcondensed milk\b/, 1], [/\bbeef\b|\bminced?\b/, 0.4],
];

// Cuisines (choix de l'appli) -> pays TheMealDB
const CUISINE_COUNTRIES = {
  "Française": ["France", "Belgium", "Switzerland"],
  "Italienne": ["Italy"],
  "Asiatique": ["China", "Thailand", "Vietnam", "Cambodia", "Japan", "Malaysia", "South Korea", "North Korea", "Indonesia", "Philippines", "Taiwan", "Singapore", "Laos", "Myanmar", "Hong Kong"],
  "Mexicaine": ["Mexico"],
  "Indienne": ["India", "Pakistan", "Sri Lanka", "Bangladesh", "Nepal"],
  "Méditerranéenne": ["Greece", "Spain", "Italy", "Turkey", "Portugal", "Croatia", "Cyprus", "Lebanon", "Malta", "Albania"],
  "Orientale": ["Morocco", "Algeria", "Tunisia", "Egypt", "Lebanon", "Turkey", "Syria", "Saudi Arabia", "Iran", "Iraq", "Jordan", "Israel", "Palestine", "Yemen", "Oman", "United Arab Emirates", "Libya"],
  "Américaine": ["United States", "Canada"],
  "Japonaise": ["Japan"],
};

const COUNTRY_FR = {
  "France": "Française", "Italy": "Italienne", "Spain": "Espagnole", "United Kingdom": "Britannique", "United States": "Américaine",
  "Canada": "Canadienne", "Mexico": "Mexicaine", "India": "Indienne", "China": "Chinoise", "Japan": "Japonaise", "Thailand": "Thaïe",
  "Vietnam": "Vietnamienne", "Morocco": "Marocaine", "Algeria": "Algérienne", "Tunisia": "Tunisienne", "Turkey": "Turque",
  "Greece": "Grecque", "Portugal": "Portugaise", "Poland": "Polonaise", "Netherlands": "Néerlandaise", "Jamaica": "Jamaïcaine",
  "Ireland": "Irlandaise", "Malaysia": "Malaisienne", "Egypt": "Égyptienne", "Croatia": "Croate", "Russia": "Russe",
  "Ukraine": "Ukrainienne", "Belgium": "Belge", "Norway": "Norvégienne", "Cambodia": "Cambodgienne", "Colombia": "Colombienne",
  "Brazil": "Brésilienne", "Argentina": "Argentine", "Lebanon": "Libanaise", "Philippines": "Philippine", "South Korea": "Coréenne",
  "Australia": "Australienne", "Germany": "Allemande", "Saudi Arabia": "Saoudienne", "Kenya": "Kényane", "Venezuela": "Vénézuélienne",
};

const CATEGORY_FR = {
  Beef: "Bœuf", Chicken: "Poulet", Seafood: "Poisson / fruits de mer", Pork: "Porc", Lamb: "Agneau", Goat: "Chèvre",
  Vegetarian: "Végétarien", Vegan: "Vegan", Pasta: "Pâtes", Miscellaneous: "Divers",
};

// Petit dictionnaire pour afficher les ingrédients en français
const ING_FR = {
  "salt": "sel", "garlic": "ail", "onion": "oignon", "onions": "oignons", "butter": "beurre", "olive oil": "huile d'olive", "sugar": "sucre",
  "water": "eau", "milk": "lait", "egg": "œuf", "eggs": "œufs", "vegetable oil": "huile végétale", "pepper": "poivre", "parsley": "persil",
  "flour": "farine", "plain flour": "farine", "potatoes": "pommes de terre", "carrots": "carottes", "black pepper": "poivre noir",
  "soy sauce": "sauce soja", "spring onions": "oignons nouveaux", "coriander": "coriandre", "lime": "citron vert", "paprika": "paprika",
  "lemon": "citron", "red pepper": "poivron rouge", "ginger": "gingembre", "thyme": "thym", "garlic clove": "gousse d'ail",
  "chicken stock": "bouillon de volaille", "red chilli": "piment rouge", "tomato puree": "concentré de tomate", "brown sugar": "sucre roux",
  "oil": "huile", "cinnamon": "cannelle", "tomato": "tomate", "tomatoes": "tomates", "bay leaf": "feuille de laurier", "bay leaves": "feuilles de laurier",
  "coconut milk": "lait de coco", "cornstarch": "fécule de maïs", "red onions": "oignons rouges", "red onion": "oignon rouge", "mint": "menthe",
  "lemon juice": "jus de citron", "cumin": "cumin", "ground cumin": "cumin moulu", "unsalted butter": "beurre doux", "fish sauce": "sauce poisson",
  "rice": "riz", "double cream": "crème entière", "heavy cream": "crème entière", "beef": "bœuf", "egg yolks": "jaunes d'œufs", "bacon": "lardons / bacon",
  "sunflower oil": "huile de tournesol", "beef stock": "bouillon de bœuf", "celery": "céleri", "vegetable stock": "bouillon de légumes",
  "almonds": "amandes", "shallots": "échalotes", "bread": "pain", "cucumber": "concombre", "cilantro": "coriandre", "nutmeg": "muscade",
  "chorizo": "chorizo", "breadcrumbs": "chapelure", "chicken thighs": "hauts de cuisse de poulet", "honey": "miel", "sesame seed oil": "huile de sésame",
  "extra virgin olive oil": "huile d'olive vierge extra", "greek yogurt": "yaourt grec", "mushrooms": "champignons", "green chilli": "piment vert",
  "cardamom": "cardamome", "chicken": "poulet", "sour cream": "crème aigre", "orange": "orange", "cayenne pepper": "piment de Cayenne",
  "cabbage": "chou", "mayonnaise": "mayonnaise", "leek": "poireau", "green pepper": "poivron vert", "mustard": "moutarde", "basil": "basilic",
  "raisins": "raisins secs", "scallions": "oignons nouveaux", "dill": "aneth", "chicken breast": "blanc de poulet", "chicken breasts": "blancs de poulet",
  "cherry tomatoes": "tomates cerises", "turmeric": "curcuma", "white wine": "vin blanc", "red wine": "vin rouge", "ground beef": "bœuf haché",
  "minced beef": "bœuf haché", "rosemary": "romarin", "parmesan": "parmesan", "rice noodles": "nouilles de riz", "mozzarella": "mozzarella",
  "ground ginger": "gingembre moulu", "tinned tomatos": "tomates en conserve", "chopped tomatoes": "tomates concassées", "cloves": "clous de girofle",
  "pork": "porc", "prawns": "crevettes", "king prawns": "gambas", "chives": "ciboulette", "chickpeas": "pois chiches", "lamb": "agneau",
  "green beans": "haricots verts", "sesame seed": "graines de sésame", "rice vinegar": "vinaigre de riz", "worcestershire sauce": "sauce Worcestershire",
  "basil leaves": "feuilles de basilic", "cream cheese": "fromage frais", "peanuts": "cacahuètes", "saffron": "safran", "oregano": "origan",
  "dried oregano": "origan séché", "aubergine": "aubergine", "walnuts": "noix", "feta": "feta", "plum tomatoes": "tomates olivettes",
  "creme fraiche": "crème fraîche", "spinach": "épinards", "chilli": "piment", "lettuce": "laitue", "oyster sauce": "sauce d'huître",
  "garlic powder": "ail en poudre", "curry powder": "curry en poudre", "salmon": "saumon", "tuna": "thon", "cod": "cabillaud",
  "potato": "pomme de terre", "sweet potato": "patate douce", "sweet potatoes": "patates douces", "carrot": "carotte", "courgette": "courgette",
  "courgettes": "courgettes", "zucchini": "courgette", "broccoli": "brocoli", "cauliflower": "chou-fleur", "avocado": "avocat", "lentils": "lentilles",
  "red lentils": "lentilles corail", "spaghetti": "spaghetti", "penne": "penne", "pasta": "pâtes", "noodles": "nouilles", "tofu": "tofu",
  "cheddar cheese": "cheddar", "cheese": "fromage", "ham": "jambon", "sausages": "saucisses", "turkey": "dinde", "duck": "canard",
  "white fish": "poisson blanc", "haddock": "haddock", "mussels": "moules", "red wine vinegar": "vinaigre de vin rouge",
  "white wine vinegar": "vinaigre de vin blanc", "vinegar": "vinaigre", "yogurt": "yaourt", "coriander leaves": "feuilles de coriandre",
  "garam masala": "garam masala", "ground coriander": "coriandre moulue", "chilli powder": "piment en poudre", "smoked paprika": "paprika fumé",
  "frozen peas": "petits pois surgelés", "peas": "petits pois", "sweetcorn": "maïs", "corn": "maïs", "kidney beans": "haricots rouges",
  "black beans": "haricots noirs", "tortillas": "tortillas", "lime juice": "jus de citron vert", "chicken thigh": "haut de cuisse de poulet",
  "lemongrass": "citronnelle", "star anise": "anis étoilé", "fennel": "fenouil", "tahini": "tahini", "pine nuts": "pignons de pin",
  "spring onion": "oignon nouveau", "red chillies": "piments rouges", "chopped onion": "oignon haché", "pork belly": "poitrine de porc",
  "beef brisket": "poitrine de bœuf", "lamb mince": "agneau haché", "vegetable oil spray": "huile en spray", "kosher salt": "gros sel",
  "sea salt": "sel de mer", "minced garlic": "ail haché", "brown rice": "riz complet", "stir-fry vegetables": "légumes pour wok",
  "white rice": "riz blanc", "basmati rice": "riz basmati", "jasmine rice": "riz jasmin", "arborio rice": "riz arborio",
  "chicken stock cube": "cube de bouillon de volaille", "stock cube": "cube de bouillon", "egg yolk": "jaune d'œuf",
  "beef mince": "bœuf haché", "pork mince": "porc haché", "chicken legs": "cuisses de poulet", "fennel seeds": "graines de fenouil",
  "mustard seeds": "graines de moutarde", "cumin seeds": "graines de cumin", "plain yogurt": "yaourt nature", "tomato paste": "concentré de tomate",
  "caster sugar": "sucre en poudre", "egg white": "blanc d'œuf", "sage": "sauge", "red cabbage": "chou rouge", "daikon radish": "radis blanc (daikon)",
  "chicken liver": "foies de volaille", "baguette": "baguette", "onion salt": "sel à l'oignon", "celery salt": "sel de céleri",
  "granulated sugar": "sucre", "golden caster sugar": "sucre blond", "potato starch": "fécule de pomme de terre", "dijon mustard": "moutarde de Dijon",
  "apple cider vinegar": "vinaigre de cidre", "allspice": "piment de la Jamaïque", "chili powder": "piment en poudre", "sriracha": "sriracha",
  "galangal paste": "pâte de galanga", "sake": "saké", "rice wine": "vin de riz", "peanut butter": "beurre de cacahuète", "stock": "bouillon",
  "beans": "haricots", "plantain": "banane plantain", "cassava": "manioc", "yam": "igname", "okra": "gombos", "snails": "escargots",
  "rabbit": "lapin", "veal": "veau", "squid": "calamars", "sardines": "sardines", "mackerel": "maquereau", "fish": "poisson",
  "wine": "vin", "cider": "cidre", "brandy": "alcool (cognac, rhum…)", "capers": "câpres", "nuts": "fruits à coque", "pastry": "pâte (brisée, feuilletée…)",
  "lettuce": "salade", "bulgur": "boulgour", "merguez lamb": "merguez", "curry powder": "curry", "icing sugar": "sucre glace", "squash": "courge", "butternut squash": "courge butternut",
  "asparagus": "asperges", "lemongrass stalks": "tiges de citronnelle", "lime leaves": "feuilles de combava", "lasagne sheets": "feuilles de lasagne",
  "passata": "coulis de tomate", "mozzarella balls": "boules de mozzarella", "pecorino": "pecorino", "galangal": "galanga",
  "red pepper flakes": "piment en flocons", "chilli flakes": "piment en flocons", "bowtie pasta": "farfalle", "pizza dough": "pâte à pizza",
  "puff pastry": "pâte feuilletée", "shortcrust pastry": "pâte brisée", "oyster mushrooms": "pleurotes", "birds-eye chillies": "piments oiseau",
  "red chilli": "piment rouge", "green chilli": "piment vert", "hotsauce": "sauce piquante", "hot sauce": "sauce piquante", "shallot": "échalote",
  "challots": "échalotes", "swede": "rutabaga", "turnips": "navets", "celeriac": "céleri-rave", "marjoram": "marjolaine", "coconut": "noix de coco",
  "tamarind paste": "pâte de tamarin", "sweet chilli sauce": "sauce chili douce", "bamboo shoots": "pousses de bambou", "bean sprouts": "pousses de soja",
  "pak choi": "pak choï", "bok choy": "pak choï", "baby spinach": "pousses d'épinards", "rocket": "roquette", "watercress": "cresson",
  "frozen peas": "petits pois surgelés", "egg noodles": "nouilles aux œufs", "udon noodles": "nouilles udon", "sesame oil": "huile de sésame",
  "chicken breast": "blanc de poulet", "chicken thigh": "haut de cuisse de poulet", "red pepper": "poivron rouge", "garlic": "ail", "egg": "œufs",
  "salt": "sel", "pepper": "poivre", "flour": "farine", "double cream": "crème entière", "minced beef": "bœuf haché", "chopped tomatoes": "tomates concassées",
  "spring onion": "oignon nouveau", "coriander": "coriandre", "parsley": "persil", "basil": "basilic", "lemon": "citron", "lime": "citron vert",
  "mushrooms": "champignons", "courgettes": "courgettes", "aubergine": "aubergine", "prawns": "crevettes", "greek yogurt": "yaourt grec",
  "vegetable oil": "huile végétale", "bay leaf": "laurier", "red onion": "oignon rouge", "parmesan cheese": "parmesan", "grated parmesan": "parmesan râpé", "cheddar": "cheddar", "goats cheese": "fromage de chèvre", "free-range eggs": "œufs plein air", "baking powder": "levure chimique", "yeast": "levure",
};

const UNIT_FR = [
  [/\btablespoons?\b|\btbsp?s?\.?(?=\s|$)|\btbls?p?\b|\btbs\b/gi, "c. à s."], [/\bteaspoons?\b|\btsps?\.?(?=\s|$)/gi, "c. à c."],
  [/\bcloves?\b/gi, "gousse(s)"], [/\bpinch(es)?\b/gi, "pincée"], [/\bhandfuls?\b/gi, "poignée"], [/\bsprinkl?(ing|e)\b/gi, "une pincée"],
  [/\bto taste\b|\bto serve\b|\bto season\b|\bseasoning\b/gi, "selon goût"], [/\bto garnish\b|\bfor garnish\b|\bgarnish\b/gi, "pour décorer"],
  [/\bfor frying\b/gi, "pour la cuisson"], [/\bas (required|needed)\b/gi, "selon besoin"], [/\boptional\b/gi, "facultatif"],
  [/\bdash(es)?\b/gi, "trait"], [/\bslices?\b/gi, "tranche(s)"], [/\bcans?\b|\btins?\b/gi, "boîte(s)"], [/\bjars?\b/gi, "bocal"],
  [/\bpackets?\b|\bpackages?\b|\bpacks?\b|\bsachets?\b/gi, "sachet(s)"], [/\bbunch(es)?\b/gi, "botte"], [/\bsprigs?\b/gi, "brin(s)"],
  [/\bheads?\b/gi, "tête(s)"], [/\bstalks?\b|\bsticks?\b/gi, "branche(s)"], [/\bleaves\b/gi, "feuilles"], [/\bpieces?\b/gi, "morceau(x)"],
  [/\bjuice of\b/gi, "jus de"], [/\bzest of\b/gi, "zeste de"], [/\bjuice\b/gi, "jus"], [/\bzest\b/gi, "zeste"],
  [/\bfinely chopped\b/gi, "finement haché"], [/\broughly chopped\b|\bcoarsely chopped\b/gi, "grossièrement haché"],
  [/\bthinly sliced\b/gi, "en fines tranches"], [/\bcut into\b/gi, "coupé en"], [/\bcubed\b/gi, "en cubes"], [/\bcubes?\b/gi, "cubes"],
  [/\bchopped\b/gi, "haché"], [/\bfinely\b/gi, "finement"], [/\bthinly\b/gi, "finement"], [/\broughly\b/gi, "grossièrement"], [/\bsliced\b/gi, "émincé"],
  [/\bdiced\b/gi, "en dés"], [/\bminced\b/gi, "haché"], [/\bgrated\b|\bshredded\b/gi, "râpé"], [/\bcrushed\b/gi, "écrasé"], [/\bpeeled\b/gi, "épluché"],
  [/\bhalved\b/gi, "coupé en deux"], [/\bquartered\b/gi, "en quartiers"], [/\bdrained\b/gi, "égoutté"], [/\brinsed\b/gi, "rincé"],
  [/\bbeaten\b/gi, "battu"], [/\bsoftened\b/gi, "ramolli"], [/\bmelted\b/gi, "fondu"], [/\bcooked\b/gi, "cuit"], [/\bboiled\b/gi, "bouilli"],
  [/\bfrozen\b/gi, "surgelé"], [/\bdried\b/gi, "séché"], [/\bsoaked\b/gi, "trempé"], [/\bboneless\b/gi, "désossé(s)"], [/\bskinless\b/gi, "sans peau"],
  [/\bskin[- ]on\b/gi, "avec la peau"], [/\bbone[- ]in\b/gi, "avec l'os"], [/\btrimmed\b/gi, "paré"], [/\bseeded\b|\bdeseeded\b/gi, "épépiné"],
  [/\bat room temperature\b/gi, "à température ambiante"], [/\bcold\b/gi, "froid"], [/\bwarm\b/gi, "tiède"], [/\bhot\b/gi, "chaud"],
  [/\bextra[- ]large\b/gi, "très gros"], [/\blarge\b/gi, "gros"], [/\bsmall\b/gi, "petit"], [/\bmedium\b/gi, "moyen"], [/\bbig\b/gi, "gros"],
  [/\bred\b/gi, "rouge"], [/\bgreen\b/gi, "vert"], [/\byellow\b/gi, "jaune"], [/\bwhite\b/gi, "blanc"], [/\bblack\b/gi, "noir"],
  [/\bwhole\b/gi, "entier"], [/\bfresh\b/gi, "frais"], [/\bground\b/gi, "moulu"], [/\bripe\b/gi, "mûr"], [/\bheaped\b/gi, "bombée"], [/\blevel\b/gi, "rase"],
  [/\babout\b|\baround\b|\bapprox\.?/gi, "environ"], [/\bfew\b/gi, "quelques"], [/\bplus\b/gi, "plus"], [/\bextra\b/gi, "en plus"],
  [/\band\b/gi, "et"], [/\bor\b/gi, "ou"], [/\bof\b/gi, "de"], [/\bfor\b/gi, "pour"], [/\bwith\b/gi, "avec"], [/\bin\b/gi, "en"],
];

// Grammes pour une tasse (cup US ≈ 240 ml) d'ingrédients solides
const CUP_GRAMS = [
  [/flour|farine/, 125], [/icing sugar|powdered sugar/, 120], [/brown sugar/, 220], [/sugar/, 200], [/\brice\b/, 190], [/oats/, 90],
  [/parmesan|pecorino|grated cheese|cheddar|mozzarella|cheese/, 100], [/breadcrumbs|panko/, 60], [/butter/, 225],
  [/almond|walnut|cashew|peanut|pecan|hazelnut|nuts/, 140], [/spinach|rocket|lettuce|kale|basil|parsley|coriander|cilantro|herbs?/, 30],
  [/peas|corn|sweetcorn/, 150], [/beans|chickpea|lentil/, 180], [/quinoa|couscous|bulgur/, 170], [/pasta|macaroni|penne|farfalle/, 100],
  [/mushroom/, 70], [/onion|shallot|pepper|carrot|celery|tomato|courgette|zucchini|broccoli|cabbage|squash/, 150],
  [/coconut/, 85], [/cocoa/, 100], [/chocolate/, 170], [/raisin|cranberr/, 150], [/berries|blueberr|strawberr|raspberr/, 150],
];

function fracToNum(s) {
  s = String(s).trim().replace(",", ".");
  if (/\s/.test(s)) return s.split(/\s+/).reduce((t, x) => t + fracToNum(x), 0);
  if (s.includes("/")) { const [a, b] = s.split("/").map(Number); return b ? a / b : 0; }
  return Number(s);
}

function numFr(n) {
  return String(Math.round(n * 10) / 10).replace(".", ",");
}

function gramsText(g) {
  if (g >= 1000) return numFr(Math.round(g / 100) / 10) + " kg";
  return (g < 20 ? Math.max(1, Math.round(g)) : g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10) + " g";
}

function mlText(ml) {
  if (ml >= 1000) return numFr(Math.round(ml / 100) / 10) + " L";
  if (ml < 100 && ml >= 10) return numFr(Math.round(ml / 10)) + " cl";
  return (ml < 10 ? Math.max(1, Math.round(ml)) : Math.round(ml / 10) * 10) + " ml";
}

const LIQUID_NAME = /(milk|lait|water|eau|stock|broth|bouillon|cream|crème|juice|jus|wine|vin|oil|huile|sauce|vinegar|vinaigre|passata|yogh?urt|beer|bière|syrup|sirop|honey|miel|coconut milk)/;

// Mesure affichée en unités françaises : g, kg, ml, cl, L, cm, °C, c. à s.…
function measureFr(m, name = "") {
  if (!m) return "";
  let s = convertUnits(m, name);
  UNIT_FR.forEach(([r, fr]) => { s = s.replace(r, fr); });
  return s.replace(/\s+/g, " ").replace(/\s+([,)])/g, "$1").trim();
}

// Convertit les unités impériales (oz, lb, cups, inch, °F…) en unités françaises, dans une mesure ou un texte
function convertUnits(m, name = "", prose = false) {
  if (!m) return "";
  const key = String(name).toLowerCase();
  let s = " " + String(m).trim().replace(/½/g, " 1/2").replace(/¼/g, " 1/4").replace(/¾/g, " 3/4").replace(/⅓/g, " 1/3").replace(/⅔/g, " 2/3") + " ";
  const N = String.raw`(\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+)`;
  const re = (u) => new RegExp(N + String.raw`\s*-?\s*` + u, "gi");
  s = s.replace(re(String.raw`(?:fl\.?\s*oz|fluid ounces?)\.?`), (_, n) => mlText(fracToNum(n) * 30));
  s = s.replace(re(String.raw`(?:lbs?|pounds?)\b\.?`), (_, n) => gramsText(fracToNum(n) * 454));
  s = s.replace(re(String.raw`(?:oz|ounces?)\b\.?`), (_, n) => gramsText(fracToNum(n) * 28.35));
  s = s.replace(re(String.raw`(?:sticks?)\s+(?:of\s+)?butter\b`), (_, n) => gramsText(fracToNum(n) * 113));
  if (/butter|beurre/.test(key)) s = s.replace(re(String.raw`sticks?\b`), (_, n) => gramsText(fracToNum(n) * 113));
  const cm = (n) => { const v = fracToNum(n) * 2.5; return numFr(v < 3 ? Math.max(0.5, Math.round(v * 2 - 0.01) / 2) : Math.round(v)) + " cm"; };
  if (!prose) s = s.replace(new RegExp(String.raw`cut into\s+` + N + String.raw`\s*-?\s*(?:inch(?:es)?|in\.?|")\s+(cubes|pieces|chunks|slices|strips|rounds)`, "gi"),
    (_, n, w) => `coupé en ${{ cubes: "cubes", pieces: "morceaux", chunks: "morceaux", slices: "tranches", strips: "lanières", rounds: "rondelles" }[w.toLowerCase()]} de ${cm(n)}`);
  s = s.replace(re(String.raw`(?:pints?)\b`), (_, n) => mlText(fracToNum(n) * 568));
  s = s.replace(re(String.raw`(?:quarts?)\b`), (_, n) => mlText(fracToNum(n) * 950));
  s = s.replace(re(String.raw`(?:gallons?)\b`), (_, n) => mlText(fracToNum(n) * 3785));
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*-?\s*(?:inch(?:es)?|in\.|")/gi, (_, a, b) => `${Math.round(fracToNum(a) * 2.5)} x ${Math.round(fracToNum(b) * 2.5)} cm`);
  s = s.replace(re(String.raw`(?:inch(?:es)?|in\.|")(?=[\s,.;:)-]|$)`), (_, n) => cm(n));
  s = s.replace(re(String.raw`cups?\b`), (_, n) => {
    const q = fracToNum(n);
    const hit = !LIQUID_NAME.test(key) && CUP_GRAMS.find(([r]) => r.test(key));
    return hit ? gramsText(q * hit[1]) : mlText(q * 240);
  });
  s = s.replace(/(-?\d+(?:\.\d+)?)\s*°?\s*F(?![a-zA-Z])/g, (_, n) => { const c = (Number(n) - 32) * 5 / 9; return `${c >= 100 ? Math.round(c / 10) * 10 : Math.round(c / 5) * 5} °C`; });
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(g|kg|ml|cl|l)\b(?!\S)/gi, (_, n, u) => `${n.replace(".", ",")} ${u.toLowerCase() === "l" ? "L" : u.toLowerCase()}`);
  s = s.replace(/(\d)\s*(g|ml)(?=[a-z])/gi, "$1 $2 ");
  return s.slice(1, -1);
}

// Pour les étapes d'une recette : °F et unités impériales -> unités françaises
function convertText(t) {
  if (!t) return t;
  let s = String(t).replace(/(\d+)\s*(?:°|º|degrees?|degrés?)\s*(?:F\b|Fahrenheit)/gi, "$1F").replace(/(\d{3})\s*f\b(?=\s*oven)/gi, "$1F");
  s = s.replace(/(\d+)\s*(?:°|º|degrees?|degrés?)?\s*C\s*\/\s*\d+\s*(?:°|º)?\s*F\b/gi, "$1 °C"); // "180C/350F"
  s = s.replace(/\(\s*\d+\s*(?:°|º)?\s*F\s*\)/g, ""); // "180 °C (350 °F)"
  return convertUnits(s, "", true).replace(/ °C\s+([.,;)])/g, " °C$1");
}

// Liste d'ingrédients affichable [nom, quantité] (recettes FR : texte d'origine)
function ingredientList(m) {
  const g = (en, q, shown) => (typeof measureWithGrams === "function" ? measureWithGrams(en, q, shown) : shown);
  if (m.ingFr) return m.ingFr.map(([n, q], i) => [n, g(m.ing[i] ? m.ing[i][0] : n, m.ing[i] ? m.ing[i][1] : q, q)]);
  return m.ing.map(([n, q]) => [ingredientFr(n), g(n, q, measureFr(q, n))]);
}

// Photo d'une recette (TheMealDB : tailles /preview /medium ; Wikibooks : URL directe ; sinon illustration)
const NO_PHOTO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f3e3cf"/><text x="50" y="62" font-size="44" text-anchor="middle">🍲</text></svg>');
function thumbOf(m, size = "preview") {
  if (!m.thumb) return NO_PHOTO;
  return m.lang === "fr" ? m.thumb : m.thumb + "/" + size;
}

function ingredientFr(name) {
  const k = name.trim().toLowerCase();
  return ING_FR[k] || cachedTranslation(k) || name.trim();
}

// ---------- Catalogue ----------
function trimMeal(m) {
  const ing = [];
  for (let i = 1; i <= 20; i++) {
    const n = (m["strIngredient" + i] || "").trim();
    if (n) ing.push([n, (m["strMeasure" + i] || "").trim()]);
  }
  return {
    id: m.idMeal, name: m.strMeal, cat: m.strCategory, country: m.strCountry || m.strArea || "",
    thumb: m.strMealThumb, instr: m.strInstructions || "", source: m.strSource || "", youtube: m.strYoutube || "",
    tags: m.strTags || "", ing,
  };
}

async function fetchCatalog(onProgress) {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (Date.now() - c.ts < CATALOG_TTL && c.meals && c.meals.length) return c.meals;
    }
  } catch (e) { /* cache indisponible */ }

  const letters = "abcdefghijklmnopqrstuvwxyz".split("");
  let done = 0;
  const results = await Promise.all(letters.map(async (l) => {
    const res = await fetch(`${MEALDB}/search.php?f=${l}`);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    done++;
    if (onProgress) onProgress(done, letters.length);
    return data.meals || [];
  }));
  const seen = new Set();
  const meals = results.flat()
    .filter((m) => MAIN_CATEGORIES.includes(m.strCategory))
    .filter((m) => {
      // supprime les doublons ("Fettuccine Alfredo" / "Fettucine alfredo")
      const k = m.strMeal.toLowerCase().replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map(trimMeal);
  try { localStorage.setItem(CATALOG_KEY, JSON.stringify({ ts: Date.now(), meals })); } catch (e) { /* trop gros ou indisponible */ }
  return meals;
}

// ---------- Analyse d'une recette ----------
// Équipement de cuisine : ce que la recette demande (repéré dans le nom et les étapes)
const EQUIPMENT = [
  { id: "four", icon: "🔥", label: "Four", re: /\b(oven|preheat|pre-heat|bake[ds]?|baking|roast(ed|ing)?|gratin|four|enfourn|préchauff|rôti[rs]?|au four|gril du four|sous le gril|(under|heat|preheat|pre-heat) the grill|grill (until|for \d))\b/ },
  { id: "micro-ondes", icon: "📡", label: "Micro-ondes", re: /\b(microwave|micro-?ondes?)\b/ },
  { id: "mixeur", icon: "🌀", label: "Mixeur / robot", re: /\b(blend(er|ed|ing)?|food processor|liquidi[sz]e|purée? with a stick|stick blender|hand blender|mixe[rz]?|mixeur|robot|blitz)\b/ },
  { id: "airfryer", icon: "🍟", label: "Air fryer", re: /\b(air[- ]?fr(yer|y|ied)|friteuse sans huile)\b/ },
  { id: "friteuse", icon: "🫕", label: "Friteuse", re: /\b(deep[- ]?fr(y|ied|ying|yer)|deep fat|friteuse|bain de friture)\b/ },
  { id: "mijoteuse", icon: "🍲", label: "Mijoteuse", re: /\b(slow[- ]?cooker|crock[- ]?pot|mijoteuse)\b/ },
  { id: "autocuiseur", icon: "♨️", label: "Cocotte-minute", re: /\b(pressure cooker|instant pot|autocuiseur|cocotte[- ]minute)\b/ },
  { id: "barbecue", icon: "🍖", label: "Barbecue / plancha", re: /\b(barbecue|bbq|braai|plancha|charcoal)\b/ },
  { id: "wok", icon: "🥘", label: "Wok", re: /\bwok\b/ },
];
// sans friteuse ni wok, une poêle / une casserole d'huile suffit : pas bloquant
const EQUIP_OPTIONAL = new Set(["friteuse", "wok"]);

function equipmentNeeds(meal) {
  const text = (meal.name + " \n " + meal.instr).toLowerCase();
  return EQUIPMENT.filter((e) => e.re.test(text)).map((e) => e.id);
}

function analyse(meal) {
  if (meal._a) return meal._a;
  const ings = meal.ing.map(([n]) => n.toLowerCase());
  const ingsFr = (meal.ingFr || []).map(([n]) => n.toLowerCase());
  const all = ings.join(" | ");
  const name = meal.name.toLowerCase();
  const instr = meal.instr.toLowerCase();
  const has = (re) => ings.some((i) => re.test(i));

  const meat = meal.cat === "Beef" || meal.cat === "Pork" || meal.cat === "Lamb" || meal.cat === "Goat" || meal.cat === "Chicken" ||
    ings.some((i) => RE.meat.test(i) && !/\bvegetable\b/.test(i) && !/goats? cheese/.test(i));
  // Sauces, condiments et accompagnements : pas un vrai plat
  const notMain = /\b(dip|dressing|chutney|relish|pickles?|sauerkraut|kimchi|marinade|seasoning|spice mix|gravy|condiment|vinaigrette|jam|preserve)\b/.test(name) ||
    /\b(sauce|salsa|pickled|slaw|coleslaw|butter|paste|stock|bread|toast)\b/.test(name) &&
    !/\b(with|and|&|in|pasta|spaghetti|noodles|chicken|beef|pork|lamb|fish|salmon|prawns?|curry)\b/.test(name) && meal.lang !== "fr" || meal.ing.length < (meal.lang === "fr" ? 3 : 5) ||
    /\b(cake|cakes|brownies?|cookies?|muffins?|cupcakes?|pudding|tart|cheesecake|pancakes?|smoothie|ice cream|fudge)\b/.test(name);
  const fish = meal.cat === "Seafood" || has(RE.fish);
  const dairy = ings.some((i) => RE.dairy.test(i));
  const egg = has(RE.egg);
  const gluten = ings.some((i) => RE.gluten.test(i) && !RE.glutenOk.test(i));

  // Score healthy (0) -> plaisir (6)
  let raw = 0;
  HEAVY.forEach(([re, w]) => { if (ings.some((i) => re.test(i))) raw += w; });
  if (/deep[- ]?fr(y|ied)|deep fat/.test(instr)) raw += 2;
  if (/\b(fried|burger|pie|cheesy|creamy|loaded|battered|crispy)\b/.test(name)) raw += 1;
  const vegCount = new Set(ings.filter((i) => RE.veg.test(i))).size;
  raw -= Math.min(vegCount, 6) * 0.4;
  if (/\b(lentil|chickpea|beans|quinoa)\b/.test(all)) raw -= 0.5;
  if (meal.cat === "Seafood" || /\b(salmon|cod|tuna|mackerel|trout)\b/.test(all)) raw -= 0.7;
  if (/\b(salad|soup|grilled|steamed|stir[- ]?fry|poke|broth)\b/.test(name)) raw -= 1;
  const health = Math.max(0, Math.min(6, Math.round(2.5 + raw * 0.9)));

  // Temps estimé (minutes) d'après les durées citées dans la recette
  let minutes = 0;
  instr.replace(/(\d+)(?:\s*(?:-|to|–)\s*(\d+))?\s*(minutes?|mins?)\b/g, (_, a, b) => { minutes += Number(b || a); return ""; });
  instr.replace(/(\d+(?:\.\d+)?|an?|one|two)(?:\s*(?:-|to|–)\s*(\d+))?\s*(hours?|hrs?)\b/g, (_, a, b) => {
    const n = Number(b || ({ a: 1, an: 1, one: 1, two: 2 }[a] ?? a));
    minutes += n * 60; return "";
  });
  if (/overnight|toute la nuit|la veille/.test(instr)) minutes += 240;
  // durées en français : "4h30", "1 h", "deux heures"
  instr.replace(/(\d+)\s*h\s*(\d{1,2})?(?![a-z])/g, (_, h, mn) => { minutes += Number(h) * 60 + Number(mn || 0); return ""; });
  instr.replace(/\b(une|deux|trois)\s+heures?\b/g, (_, w) => { minutes += { une: 60, deux: 120, trois: 180 }[w]; return ""; });
  const words = instr.split(/\s+/).length;
  let time = 15 + Math.min(minutes, 300);
  if (minutes === 0) time = 15 + Math.round(words / 8);
  time = Math.max(15, Math.min(300, Math.round(time / 5) * 5));

  // Coût estimé par portion (€)
  let cost = 0.9;
  if (/\b(beef|steak|brisket|lamb|mutton|veal|duck|venison|goat)\b/.test(all) || ["Beef", "Lamb", "Goat"].includes(meal.cat)) cost += 2.4;
  else if (RE.seafood.test(all)) cost += 3;
  else if (/\b(salmon|cod|tuna|haddock|trout|sea bass|monkfish|white fish|mackerel)\b/.test(all)) cost += 2.4;
  else if (/\b(chicken|turkey)\b/.test(all)) cost += 1.3;
  else if (RE.pork.test(all) || meal.cat === "Pork") cost += 1.2;
  if (/\b(cheese|parmesan|mozzarella|feta|halloumi)\b/.test(all)) cost += 0.4;
  if (/\bsaffron|pine nuts|truffle\b/.test(all)) cost += 0.6;
  if (meal.ing.length > 12) cost += 0.4;

  const spicy = has(RE.spicy);
  const kids = /\b(pasta|spaghetti|burger|pizza|lasagne|lasagna|macaroni|nuggets?|meatballs?|tacos?|wraps?|fajitas?|pie|risotto|carbonara|bolognese|fish (and|&) chips|sausage)\b/.test(name) || meal.cat === "Pasta";

  meal._a = {
    equip: equipmentNeeds(meal),
    ings, ingsFr, meat, fish, dairy, egg, gluten, health, time, cost, spicy, kids,
    vegetarian: !meat && !fish,
    vegan: !meat && !fish && !dairy && !egg && !has(RE.honey),
    notMain,
    pork: meal.cat === "Pork" || has(RE.pork),
    alcohol: has(RE.alcohol),
    nuts: has(RE.nuts),
    seafood: has(RE.seafood),
  };
  return meal._a;
}

// ---------- Filtres & score ----------
function matchesTerm(a, meal, term) {
  if (!term) return false;
  const t = term.toLowerCase().trim();
  if (!t) return false;
  const re = new RegExp("\\b" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(e?s)?\\b");
  return a.ings.some((i) => re.test(i)) || (a.ingsFr || []).some((i) => re.test(i)) || re.test(meal.name.toLowerCase());
}

function keyMatches(a, meal, key) {
  const re = INGREDIENT_PATTERNS[key];
  if (!re) return false;
  if (a.ings.some((i) => re.test(i))) return true;
  // la catégorie compte aussi (ex : "Chicken" -> Poulet)
  return ({ Poulet: "Chicken", "Bœuf": "Beef", Porc: "Pork", Agneau: "Lamb" }[key] === meal.cat);
}

function allowedByDiet(a, diets) {
  for (const d of diets) {
    if (d === "Végétarien" && !a.vegetarian) return false;
    if (d === "Vegan" && !a.vegan) return false;
    if (d === "Pescétarien" && a.meat) return false;
    if ((d === "Sans porc" || d === "Halal") && a.pork) return false;
    if (d === "Halal" && a.alcohol) return false;
    if (d === "Sans gluten" && a.gluten) return false;
    if (d === "Sans lactose" && a.dairy) return false;
    if (d === "Allergie fruits à coque" && a.nuts) return false;
    if (d === "Allergie fruits de mer" && a.seafood) return false;
  }
  return true;
}

function storePriceFactor(storeId) {
  return { leclerc: 0.9, lidl: 0.85, aldi: 0.85, monoprix: 1.25, biocoop: 1.35, picard: 1.1 }[storeId] || 1;
}

function portionsOf(state) {
  return (state.people - state.kids) + state.kids * 0.6;
}

// prefs = { state, customLikesEn: [], customDislikesEn: [] }
// ---------- Restes du frigo ----------
function normFr(str) {
  return String(str).toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ").trim().replace(/(s|x)$/, "");
}

let FR_TO_EN = null;
function frToEn(name) {
  if (!FR_TO_EN) {
    FR_TO_EN = {};
    Object.entries(ING_FR).forEach(([en, fr]) => fr.split(" / ").forEach((f) => {
      const k = normFr(f);
      if (!FR_TO_EN[k]) FR_TO_EN[k] = en;
    }));
  }
  return FR_TO_EN[normFr(name)] || null;
}

// Suggestions pour la saisie du frigo
function fridgeSuggestions() {
  const set = new Set(Object.keys(INGREDIENT_PATTERNS).filter((k) => !k.includes("/")));
  Object.values(ING_FR).forEach((fr) => fr.split(" / ").forEach((f) => set.add(f.charAt(0).toUpperCase() + f.slice(1))));
  return [...set].sort((a, b) => a.localeCompare(b, "fr"));
}

const FRIDGE_UNITS = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], cl: ["ml", 10], L: ["ml", 1000], "pièce(s)": ["pc", 1] };

function fridgeMatcher(item) {
  const name = item.name.trim();
  const chip = Object.keys(INGREDIENT_PATTERNS).find((k) => normFr(k) === normFr(name));
  let re;
  if (chip) re = INGREDIENT_PATTERNS[chip];
  else {
    const en = frToEn(name) || (cachedTranslation(name, "fr", "en") || "").toLowerCase() || name.toLowerCase();
    re = new RegExp("\\b" + en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/(e?s)$/, "") + "(e?s)?\\b");
  }
  const [unit, mult] = FRIDGE_UNITS[item.unit] || ["pc", 1];
  const qty = item.qty === "" || item.qty == null || isNaN(Number(item.qty)) ? null : Number(item.qty) * mult;
  return { label: name, re, qty, unit, left: qty == null ? Infinity : qty, uses: 0 };
}

function fridgeUses(meal, ctx, onlyAvailable) {
  if (!ctx.fridge || !ctx.fridge.length) return [];
  const ings = analyse(meal).ings;
  return ctx.fridge.filter((f) => (!onlyAvailable || f.left > 0) && ings.some((i) => f.re.test(i)));
}

function resetFridge(ctx) {
  ctx.fridge.forEach((f) => { f.left = f.qty == null ? Infinity : f.qty; f.uses = 0; });
}

// Retire du stock du frigo ce que la recette va consommer
function consumeFridge(meal, ctx, times = 1) {
  const factor = (ctx.portions / (meal.servings || 4)) * times;
  fridgeUses(meal, ctx, true).forEach((f) => {
    f.uses++;
    if (f.qty == null) return; // quantité non précisée : on considère qu'il y en a assez
    let consumed = false;
    meal.ing.forEach(([n, q]) => {
      if (!f.re.test(n.toLowerCase())) return;
      const key = normName(n);
      const p = parseMeasure(q, key);
      const inF = p ? convertQty(p.qty * factor, p.unit, f.unit, key) : null;
      if (inF != null) { f.left -= inF; consumed = true; }
    });
    if (!consumed) f.left = 0; // unités différentes : on suppose que la recette utilise le reste
  });
}

function buildContext(state, translatedLikes, translatedDislikes) {
  const likesKeys = Object.keys(state.ingredients).filter((k) => state.ingredients[k] === "like");
  const dislikeKeys = Object.keys(state.ingredients).filter((k) => state.ingredients[k] === "dislike");
  const slots = [];
  DAYS.forEach((d) => MEALS.forEach((m) => { if (state.planning[d][m.id]) slots.push({ day: d, meal: m.id, key: d + "-" + m.id }); }));
  // 🍱 batch cooking : le dîner cuisiné en double sert pour le midi du lendemain
  if (state.batch) {
    slots.forEach((sl) => {
      const i = DAYS.indexOf(sl.day);
      if (sl.meal === "midi" && i > 0 && state.planning[DAYS[i - 1]].soir) {
        sl.leftoverOf = DAYS[i - 1] + "-soir";
        const src = slots.find((x) => x.key === sl.leftoverOf);
        if (src) src.feeds = sl.key;
      }
    });
  }
  const portions = portionsOf(state);
  const factor = storePriceFactor(state.store);
  const targetCost = state.budget ? Number(state.budget) / Math.max(1, slots.length * portions) : null;
  return {
    state, slots, portions, factor, targetCost, likesKeys, dislikeKeys,
    likeTerms: [...state.customLikes, ...translatedLikes],
    dislikeTerms: [...state.customDislikes, ...translatedDislikes],
    countries: new Set(state.cuisines.flatMap((c) => CUISINE_COUNTRIES[c] || [])),
    wantsVeggieCuisine: state.cuisines.includes("Végétarienne"),
    fridge: (state.fridge || []).filter((f) => f.name && f.name.trim()).map(fridgeMatcher),
    ratings: state.ratings || {},
    equipment: Array.isArray(state.equipment) ? new Set(state.equipment) : null,
  };
}

function eligible(meal, ctx) {
  const a = analyse(meal);
  if (a.notMain) return false;
  if (ctx.ratings[meal.id] === -1) return false; // 👎 : plus jamais
  if (ctx.equipment && a.equip.some((e) => !ctx.equipment.has(e) && !EQUIP_OPTIONAL.has(e))) return false; // appareil manquant
  if (!allowedByDiet(a, ctx.state.diets)) return false;
  if (ctx.dislikeKeys.some((k) => keyMatches(a, meal, k))) return false;
  if (ctx.dislikeTerms.some((t) => matchesTerm(a, meal, t))) return false;
  return true;
}

function reasons(meal, ctx) {
  const a = analyse(meal);
  const r = [];
  ctx.likesKeys.forEach((k) => { if (keyMatches(a, meal, k)) r.push(k); });
  ctx.state.customLikes.forEach((t, i) => {
    if (matchesTerm(a, meal, t) || matchesTerm(a, meal, ctx.likeTerms[ctx.state.customLikes.length + i])) r.push(t);
  });
  return [...new Set(r)];
}

function score(meal, ctx, slot, prev) {
  const a = analyse(meal);
  const st = ctx.state;
  let s = 0;
  s += reasons(meal, ctx).length * 3;
  if (ctx.ratings[meal.id] === 1) s += 4; // ❤️ favori
  if (meal.lang === "fr" && ctx.state.preferFr !== false) s += 2; // 🇫🇷 recette en français
  if (ctx.equipment) {
    // les appareils « spéciaux » qu'on a : on aime s'en servir
    a.equip.forEach((e) => { if (ctx.equipment.has(e) && !["four", "micro-ondes", "mixeur"].includes(e)) s += 1.5; });
    if (a.equip.includes("friteuse") && !ctx.equipment.has("friteuse") && !ctx.equipment.has("airfryer")) s -= 1.5;
  }
  if (slot.feeds) {
    // un plat cuisiné en double doit bien se réchauffer
    if (/\b(stew|curry|chilli|chili|soup|casserole|tagine|lasagne|lasagna|bolognese|gratin|hotpot|goulash|dal|dhal|ragu|ragout|pie|bake|braised|risotto)\b/.test(meal.name.toLowerCase())) s += 1.5;
    if (/\b(salad|fried|crispy|tempura|fritters?|toast|sandwich|burger|poke|sushi)\b/.test(meal.name.toLowerCase())) s -= 2;
  }
  // les restes du frigo passent en priorité, surtout en début de semaine (produits frais)
  // (bonus dégressif : un même reste n'envahit pas toute la semaine)
  const hits = fridgeUses(meal, ctx, true);
  if (hits.length) {
    const early = ctx.slots.indexOf(slot) < 4 ? 1.5 : 0;
    s += hits.reduce((t, f) => t + 5 / (1 + f.uses * 1.5), 0) + early;
  }
  if (ctx.countries.has(meal.country)) s += 2;
  if (ctx.wantsVeggieCuisine && a.vegetarian) s += 2;
  s -= Math.abs(a.health - st.balance) * 1.2;

  const weekend = slot.day === "Samedi" || slot.day === "Dimanche";
  let limit = { express: 25, normal: 50, long: 999 }[st.cookTime] || 50;
  if (weekend) limit += 40;
  if (slot.meal === "midi" && !weekend) limit = Math.min(limit, 40);
  if (a.time > limit) s -= ((a.time - limit) / 15) * 1.5;
  if (st.cookTime === "long" && a.time >= 60) s += 0.8;

  if (st.kids > 0) {
    if (a.kids) s += 1.5;
    if (a.spicy) s -= 1;
  }
  if (ctx.targetCost) {
    const c = a.cost * ctx.factor;
    if (c > ctx.targetCost) s -= (c - ctx.targetCost) * 1.5;
  }
  if (prev) {
    if (prev.cat === meal.cat) s -= 1.5;
    if (prev.country && prev.country === meal.country) s -= 0.5;
  }
  return s + Math.random() * 1.5;
}

function pickFor(slot, pool, ctx, used, prev, exclude = new Set()) {
  let best = null;
  let bestScore = -Infinity;
  for (const meal of pool) {
    if (exclude.has(meal.id)) continue;
    let s = score(meal, ctx, slot, prev);
    if (used.has(meal.id)) s -= 8; // éviter les répétitions dans la semaine
    if (s > bestScore) { bestScore = s; best = meal; }
  }
  return best;
}

function generateMenu(catalog, ctx) {
  const pool = catalog.filter((m) => eligible(m, ctx));
  const used = new Set();
  const menu = {};
  let prev = null;
  resetFridge(ctx);
  for (const slot of ctx.slots) {
    if (slot.leftoverOf) continue; // les restes ne demandent pas de nouvelle recette
    const meal = pickFor(slot, pool, ctx, used, prev);
    if (!meal) break;
    menu[slot.key] = meal.id;
    used.add(meal.id);
    consumeFridge(meal, ctx, slot.feeds ? 2 : 1);
    prev = meal;
  }
  return { menu, poolSize: pool.length };
}

// ---------- Traduction (MyMemory, gratuite, best effort) ----------
let trCache = null;
function trLoad() {
  if (trCache) return trCache;
  try { trCache = JSON.parse(localStorage.getItem(TR_KEY) || "{}"); } catch (e) { trCache = {}; }
  return trCache;
}
function trSave() {
  try { localStorage.setItem(TR_KEY, JSON.stringify(trCache)); } catch (e) { /* ignore */ }
}

async function translate(text, from = "en", to = "fr") {
  const cache = trLoad();
  const k = from + to + ":" + text;
  if (cache[k]) return cache[k];
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.responseStatus !== 200 && data.responseStatus !== "200") throw new Error("quota");
  const out = data.responseData && data.responseData.translatedText;
  if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error("quota");
  cache[k] = out;
  trSave();
  return out;
}

function cachedTranslation(text, from = "en", to = "fr") {
  return trLoad()[from + to + ":" + text] || null;
}

// Découpe un long texte en morceaux < 450 caractères (limite MyMemory)
async function translateLong(text) {
  const sentences = text.replace(/\r/g, "").split(/(?<=[.!?\n])\s+/);
  const chunks = [];
  let cur = "";
  sentences.forEach((s) => {
    if ((cur + " " + s).length > 450) { if (cur) chunks.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
  });
  if (cur) chunks.push(cur);
  const out = [];
  for (const c of chunks) out.push(await translate(c));
  return out.join(" ");
}

if (typeof module !== "undefined") {
  module.exports = { fridgeUses, fridgeMatcher, frToEn, analyse, trimMeal, buildContext, eligible, generateMenu, score, reasons, measureFr, convertText, ingredientFr, allowedByDiet };
}
