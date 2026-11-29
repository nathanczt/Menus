// Menus – assistant de courses
// Étapes : 1. Foyer  2. Planning  3. Magasin  4. Goûts  5. Récap  6. Menus  7. Courses

const STORAGE_KEY = "menus-state-v1";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const MEALS = [
  { id: "midi", label: "Midi" },
  { id: "soir", label: "Soir" },
];

const STORES = [
  { id: "leclerc", name: "E.Leclerc", tag: "Hypermarché", price: "€", desc: "Souvent parmi les moins chers, très large choix." },
  { id: "carrefour", name: "Carrefour", tag: "Hyper / Market / City", price: "€€", desc: "Grand choix, bonne gamme bio et marque distributeur." },
  { id: "auchan", name: "Auchan", tag: "Hypermarché", price: "€€", desc: "Large rayon frais et produits du monde." },
  { id: "intermarche", name: "Intermarché", tag: "Supermarché", price: "€€", desc: "Bon rayon boucherie / poissonnerie, magasins de proximité." },
  { id: "superu", name: "Super U / Hyper U", tag: "Supermarché", price: "€€", desc: "Produits régionaux, bon rapport qualité-prix." },
  { id: "lidl", name: "Lidl", tag: "Discount", price: "€", desc: "Petits prix, choix plus restreint mais efficace." },
  { id: "aldi", name: "Aldi", tag: "Discount", price: "€", desc: "Très économique, assortiment court." },
  { id: "monoprix", name: "Monoprix", tag: "Centre-ville", price: "€€€", desc: "Pratique en ville, bonne gamme traiteur." },
  { id: "biocoop", name: "Biocoop", tag: "Bio", price: "€€€", desc: "100 % bio, vrac et produits locaux." },
  { id: "picard", name: "Picard", tag: "Surgelés", price: "€€", desc: "Surgelés de qualité, idéal en complément." },
];

const INGREDIENTS = {
  "Viandes & poissons": ["Poulet", "Bœuf", "Porc", "Agneau", "Dinde", "Saumon", "Thon", "Cabillaud", "Crevettes", "Œufs"],
  "Légumes": ["Tomates", "Courgettes", "Aubergines", "Brocoli", "Épinards", "Carottes", "Poivrons", "Champignons", "Haricots verts", "Chou-fleur", "Poireaux", "Avocat"],
  "Féculents": ["Pâtes", "Riz", "Pommes de terre", "Quinoa", "Semoule", "Lentilles", "Pois chiches", "Patate douce"],
  "Produits laitiers": ["Fromage", "Yaourt", "Crème fraîche", "Mozzarella", "Chèvre", "Lait"],
  "Autres": ["Tofu", "Oignon", "Ail", "Coriandre", "Épicé / piment", "Olives"],
};

const CUISINES = ["Française", "Italienne", "Asiatique", "Mexicaine", "Indienne", "Méditerranéenne", "Orientale", "Américaine", "Japonaise", "Végétarienne"];

const DIETS = ["Aucun", "Végétarien", "Vegan", "Sans gluten", "Sans lactose", "Sans porc", "Halal", "Pescétarien", "Allergie fruits à coque", "Allergie fruits de mer"];

const COOK_TIMES = [
  { id: "express", label: "Express (< 20 min)" },
  { id: "normal", label: "Normal (20 – 45 min)" },
  { id: "long", label: "J'ai le temps (> 45 min)" },
];

const BALANCE_LABELS = [
  "100 % healthy 🥗",
  "Plutôt healthy",
  "Healthy avec quelques écarts",
  "Équilibré ⚖️",
  "Plaisir avec un peu de légumes",
  "Plutôt plaisir",
  "100 % plaisir 🍔",
];

function defaultState() {
  const planning = {};
  DAYS.forEach((d) => {
    planning[d] = { midi: false, soir: true };
  });
  return {
    step: 1,
    people: 2,
    kids: 0,
    planning,
    store: null,
    customStore: "",
    ingredients: {}, // nom -> "like" | "dislike"
    customLikes: [],
    customDislikes: [],
    cuisines: [],
    diets: [],
    balance: 3, // 0 = 100% healthy, 6 = 100% plaisir
    cookTime: "normal",
    budget: "",
    menu: null, // { "Lundi-soir": idRecette }
    menuMeals: {}, // idRecette -> recette (copie locale)
    menuSig: null,
    fridge: [], // restes : [{ name, qty, unit }]
    menuGenId: null, // identifiant de la génération de menus en cours
    currentWeekId: null, // semaine enregistrée correspondante
    view: null, // { id, tab } pour "Mes semaines"
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch (e) { /* stockage indisponible */ }
  return defaultState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* stockage indisponible */ }
}

let state = loadState();
const app = document.getElementById("app");

function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function mealCount() {
  return DAYS.reduce((n, d) => n + MEALS.filter((m) => state.planning[d][m.id]).length, 0);
}

function storeName() {
  if (state.store === "autre") return state.customStore || "Autre";
  const s = STORES.find((x) => x.id === state.store);
  return s ? s.name : "—";
}

let enterTimer = null;
function goTo(step) {
  state.step = step;
  saveState();
  app.classList.add("enter");
  clearTimeout(enterTimer);
  enterTimer = setTimeout(() => app.classList.remove("enter"), 600);
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateSteps() {
  document.getElementById("steps").hidden = typeof state.step !== "number";
  document.querySelectorAll("#steps li").forEach((li) => {
    const n = Number(li.dataset.step);
    li.classList.toggle("active", n === state.step);
    li.classList.toggle("done", n < state.step);
  });
}

// ---------- Étape 1 : Foyer ----------
function renderPeople() {
  app.innerHTML = `
    <section class="card">
      <h2>Combien de personnes mangent à la maison ?</h2>
      <p class="hint">Cela permet d'adapter les quantités de la liste de courses.</p>

      <div class="counter">
        <button type="button" id="minus" aria-label="Moins">−</button>
        <span class="value" id="people">${state.people}</span>
        <button type="button" id="plus" aria-label="Plus">+</button>
        <span>personne${state.people > 1 ? "s" : ""}</span>
      </div>

      <div class="split">
        <label>Dont enfants
          <input type="number" id="kids" min="0" max="${state.people}" value="${state.kids}">
        </label>
      </div>

      <div class="nav">
        <span></span>
        <button class="primary" id="next">Suivant →</button>
      </div>
    </section>`;

  const setPeople = (n) => {
    state.people = Math.max(1, Math.min(20, n));
    state.kids = Math.min(state.kids, state.people);
    saveState();
    renderPeople();
  };
  app.querySelector("#minus").onclick = () => setPeople(state.people - 1);
  app.querySelector("#plus").onclick = () => setPeople(state.people + 1);
  app.querySelector("#kids").oninput = (e) => {
    const v = parseInt(e.target.value, 10);
    state.kids = isNaN(v) ? 0 : Math.max(0, Math.min(state.people, v));
    saveState();
  };
  app.querySelector("#next").onclick = () => goTo(2);
}

// ---------- Étape 2 : Planning ----------
function renderPlanning() {
  const rows = DAYS.map((d) => `
    <tr>
      <td>${d}</td>
      ${MEALS.map((m) => `
        <td><input type="checkbox" data-day="${d}" data-meal="${m.id}" ${state.planning[d][m.id] ? "checked" : ""} aria-label="${d} ${m.label}"></td>
      `).join("")}
    </tr>`).join("");

  const n = mealCount();
  app.innerHTML = `
    <section class="card">
      <h2>Quand cuisines-tu cette semaine ?</h2>
      <p class="hint">Coche les repas que tu prépares à la maison.</p>

      <table class="planning">
        <thead>
          <tr><th>Jour</th>${MEALS.map((m) => `<th>${m.label}</th>`).join("")}</tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div class="planning-tools">
        <button class="small" data-fill="soir">Tous les soirs</button>
        <button class="small" data-fill="midi">Tous les midis</button>
        <button class="small" data-fill="all">Tout cocher</button>
        <button class="small" data-fill="none">Tout décocher</button>
      </div>

      <p class="total">${n} repas à préparer cette semaine, soit ${n * state.people} portions.</p>

      <div class="nav">
        <button id="prev">← Retour</button>
        <button class="primary" id="next" ${n === 0 ? "disabled" : ""}>Suivant →</button>
      </div>
    </section>`;

  app.querySelectorAll("input[type=checkbox]").forEach((cb) => {
    cb.onchange = () => {
      state.planning[cb.dataset.day][cb.dataset.meal] = cb.checked;
      saveState();
      renderPlanning();
    };
  });
  app.querySelectorAll("[data-fill]").forEach((btn) => {
    btn.onclick = () => {
      const f = btn.dataset.fill;
      DAYS.forEach((d) => MEALS.forEach((m) => {
        if (f === "all") state.planning[d][m.id] = true;
        else if (f === "none") state.planning[d][m.id] = false;
        else if (f === m.id) state.planning[d][m.id] = true;
      }));
      saveState();
      renderPlanning();
    };
  });
  app.querySelector("#prev").onclick = () => goTo(1);
  app.querySelector("#next").onclick = () => goTo(3);
}

// ---------- Étape 3 : Magasin ----------
function renderStore() {
  const cards = STORES.map((s) => `
    <button type="button" class="store ${state.store === s.id ? "selected" : ""}" data-store="${s.id}">
      <span class="name">${s.name}</span>
      <span class="tag">${s.tag} · <span class="price">${s.price}</span></span>
      <span class="hint">${s.desc}</span>
    </button>`).join("");

  app.innerHTML = `
    <section class="card">
      <h2>Dans quel magasin fais-tu tes courses ?</h2>
      <p class="hint">Voici quelques enseignes, choisis la tienne.</p>

      <div class="stores">
        ${cards}
        <button type="button" class="store ${state.store === "autre" ? "selected" : ""}" data-store="autre">
          <span class="name">Autre magasin</span>
          <span class="hint">Marché, épicerie, autre enseigne…</span>
        </button>
      </div>

      ${state.store === "autre" ? `
        <h3>Lequel ?</h3>
        <input type="text" id="customStore" placeholder="Nom du magasin" value="${esc(state.customStore)}">
      ` : ""}

      <div class="nav">
        <button id="prev">← Retour</button>
        <button class="primary" id="next" ${state.store ? "" : "disabled"}>Suivant →</button>
      </div>
    </section>`;

  app.querySelectorAll("[data-store]").forEach((btn) => {
    btn.onclick = () => {
      state.store = btn.dataset.store;
      saveState();
      renderStore();
      if (state.store === "autre") app.querySelector("#customStore").focus();
    };
  });
  const custom = app.querySelector("#customStore");
  if (custom) custom.oninput = (e) => { state.customStore = e.target.value; saveState(); };
  app.querySelector("#prev").onclick = () => goTo(2);
  app.querySelector("#next").onclick = () => goTo(4);
}

// ---------- Étape 4 : Goûts ----------
function renderTastes() {
  const ingredientGroups = Object.entries(INGREDIENTS).map(([group, items]) => `
    <h3>${group}</h3>
    <div class="chips">
      ${items.map((i) => `<button type="button" class="chip ${state.ingredients[i] || ""}" data-ing="${esc(i)}">${esc(i)}</button>`).join("")}
    </div>`).join("");

  const customList = (list, cls, key) => list.map((v, idx) =>
    `<button type="button" class="chip ${cls}" data-remove="${key}" data-idx="${idx}" title="Retirer">${esc(v)} ✕</button>`).join("");

  app.innerHTML = `
    <section class="card">
      <h2>Parlons de tes goûts, chez ${esc(storeName())} 😋</h2>

      <h3>Ce que tu aimes / n'aimes pas</h3>
      <p class="legend">Touche un aliment : 1 fois = 👍 j'aime, 2 fois = 👎 j'aime pas, 3 fois = neutre.</p>
      ${ingredientGroups}

      <h3>Autre chose que tu adores ?</h3>
      <div class="chips">${customList(state.customLikes, "like", "customLikes")}</div>
      <div class="add-row">
        <input type="text" id="addLike" placeholder="Ex : burrata, curry…">
        <button type="button" id="addLikeBtn">Ajouter</button>
      </div>

      <h3>Autre chose que tu ne veux surtout pas ?</h3>
      <div class="chips">${customList(state.customDislikes, "dislike", "customDislikes")}</div>
      <div class="add-row">
        <input type="text" id="addDislike" placeholder="Ex : abats, céleri…">
        <button type="button" id="addDislikeBtn">Ajouter</button>
      </div>
    </section>

    <section class="card">
      <h2>Healthy ou plaisir ?</h2>
      <div class="slider-wrap">
        <input type="range" id="balance" min="0" max="6" step="1" value="${state.balance}">
        <div class="slider-labels"><span>🥗 Healthy</span><span>Plaisir 🍔</span></div>
        <div class="slider-value" id="balanceLabel">${BALANCE_LABELS[state.balance]}</div>
      </div>
    </section>

    <section class="card">
      <h2>Quelques détails en plus</h2>

      <h3>Cuisines préférées</h3>
      <div class="chips">
        ${CUISINES.map((c) => `<button type="button" class="chip ${state.cuisines.includes(c) ? "on" : ""}" data-cuisine="${c}">${c}</button>`).join("")}
      </div>

      <h3>Régime ou allergies</h3>
      <div class="chips">
        ${DIETS.map((d) => `<button type="button" class="chip ${state.diets.includes(d) ? "on" : ""}" data-diet="${d}">${d}</button>`).join("")}
      </div>

      <div class="split" style="margin-top:20px">
        <label>Temps de cuisine en semaine
          <select id="cookTime">
            ${COOK_TIMES.map((t) => `<option value="${t.id}" ${state.cookTime === t.id ? "selected" : ""}>${t.label}</option>`).join("")}
          </select>
        </label>
        <label>Budget courses / semaine (€, optionnel)
          <input type="number" id="budget" min="0" step="5" placeholder="Ex : 80" value="${esc(state.budget)}">
        </label>
      </div>

      <div class="nav">
        <button id="prev">← Retour</button>
        <button class="primary" id="next">Voir le récap →</button>
      </div>
    </section>`;

  // Cycle neutre -> like -> dislike -> neutre
  app.querySelectorAll("[data-ing]").forEach((btn) => {
    btn.onclick = () => {
      const i = btn.dataset.ing;
      const cur = state.ingredients[i];
      if (!cur) state.ingredients[i] = "like";
      else if (cur === "like") state.ingredients[i] = "dislike";
      else delete state.ingredients[i];
      btn.className = "chip " + (state.ingredients[i] || "");
      saveState();
    };
  });

  const addCustom = (inputId, key) => {
    const input = app.querySelector("#" + inputId);
    const v = input.value.trim();
    if (!v) return;
    if (!state[key].some((x) => x.toLowerCase() === v.toLowerCase())) state[key].push(v);
    saveState();
    keepScroll(renderTastes);
    app.querySelector("#" + inputId).focus();
  };
  app.querySelector("#addLikeBtn").onclick = () => addCustom("addLike", "customLikes");
  app.querySelector("#addDislikeBtn").onclick = () => addCustom("addDislike", "customDislikes");
  app.querySelector("#addLike").onkeydown = (e) => { if (e.key === "Enter") addCustom("addLike", "customLikes"); };
  app.querySelector("#addDislike").onkeydown = (e) => { if (e.key === "Enter") addCustom("addDislike", "customDislikes"); };
  app.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.onclick = () => {
      state[btn.dataset.remove].splice(Number(btn.dataset.idx), 1);
      saveState();
      keepScroll(renderTastes);
    };
  });

  app.querySelector("#balance").oninput = (e) => {
    state.balance = Number(e.target.value);
    app.querySelector("#balanceLabel").textContent = BALANCE_LABELS[state.balance];
    saveState();
  };

  const toggleIn = (list, v) => {
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1); else list.push(v);
  };
  app.querySelectorAll("[data-cuisine]").forEach((btn) => {
    btn.onclick = () => {
      toggleIn(state.cuisines, btn.dataset.cuisine);
      btn.classList.toggle("on");
      saveState();
    };
  });
  app.querySelectorAll("[data-diet]").forEach((btn) => {
    btn.onclick = () => {
      const d = btn.dataset.diet;
      if (d === "Aucun") state.diets = state.diets.includes("Aucun") ? [] : ["Aucun"];
      else {
        state.diets = state.diets.filter((x) => x !== "Aucun");
        toggleIn(state.diets, d);
      }
      saveState();
      keepScroll(renderTastes);
    };
  });

  app.querySelector("#cookTime").onchange = (e) => { state.cookTime = e.target.value; saveState(); };
  app.querySelector("#budget").oninput = (e) => { state.budget = e.target.value; saveState(); };
  app.querySelector("#prev").onclick = () => goTo(3);
  app.querySelector("#next").onclick = () => goTo(5);
}

function keepScroll(fn) {
  const y = window.scrollY;
  fn();
  window.scrollTo(0, y);
}

// ---------- Étape 5 : Récap ----------
function renderRecap() {
  const likes = [...Object.keys(state.ingredients).filter((i) => state.ingredients[i] === "like"), ...state.customLikes];
  const dislikes = [...Object.keys(state.ingredients).filter((i) => state.ingredients[i] === "dislike"), ...state.customDislikes];
  const meals = DAYS.map((d) => {
    const m = MEALS.filter((x) => state.planning[d][x.id]).map((x) => x.label.toLowerCase());
    return m.length ? `${d} (${m.join(" + ")})` : null;
  }).filter(Boolean);
  const list = (arr) => arr.length ? arr.map(esc).join(", ") : "<span class='hint'>—</span>";

  app.innerHTML = `
    <section class="card recap">
      <h2>Récapitulatif</h2>
      <dl>
        <dt>Foyer</dt>
        <dd>${state.people} personne${state.people > 1 ? "s" : ""}${state.kids ? ` dont ${state.kids} enfant${state.kids > 1 ? "s" : ""}` : ""} <button class="small" data-go="1">Modifier</button></dd>

        <dt>Repas</dt>
        <dd>${mealCount()} repas : ${meals.join(", ")} <button class="small" data-go="2">Modifier</button></dd>

        <dt>Magasin</dt>
        <dd>${esc(storeName())} <button class="small" data-go="3">Modifier</button></dd>

        <dt>J'aime</dt>
        <dd>${list(likes)}</dd>

        <dt>J'aime pas</dt>
        <dd>${list(dislikes)}</dd>

        <dt>Cuisines</dt>
        <dd>${list(state.cuisines)}</dd>

        <dt>Régime</dt>
        <dd>${list(state.diets)}</dd>

        <dt>Style</dt>
        <dd>${BALANCE_LABELS[state.balance]}</dd>

        <dt>Temps</dt>
        <dd>${COOK_TIMES.find((t) => t.id === state.cookTime).label}</dd>

        <dt>Budget</dt>
        <dd>${state.budget ? esc(state.budget) + " € / semaine" : "<span class='hint'>non précisé</span>"}</dd>
      </dl>

      <div class="nav">
        <button data-go="4">← Modifier mes goûts</button>
        <button id="reset">Tout recommencer</button>
      </div>
    </section>

    <section class="card">
      <h2>🧊 Ce qu'il te reste dans le frigo</h2>
      <p class="hint">Note les restes à finir : je privilégie les recettes qui les utilisent (plutôt en début de semaine)
        et je les retire de la liste de courses. Laisse la quantité vide si tu ne sais pas.</p>
      <div id="fridgeRows">${state.fridge.map(fridgeRowHtml).join("")}</div>
      <button class="small" id="fridgeAdd" type="button">+ Ajouter un aliment</button>
      <datalist id="fridgeList">${fridgeSuggestions().map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
    </section>

    <section class="card">
      <h2>Prêt ?</h2>
      <p class="hint">Je vais chercher des recettes sur internet (TheMealDB) qui correspondent à tes réponses.</p>
      <div class="nav"><span></span><button class="primary" id="gen">🍽️ Créer mes menus</button></div>
    </section>`;
  app.querySelector("#gen").onclick = () => { state.menuSig = null; goTo(6); };
  wireFridge();

  app.querySelectorAll("[data-go]").forEach((btn) => {
    btn.onclick = () => goTo(Number(btn.dataset.go));
  });
  app.querySelector("#reset").onclick = () => {
    if (confirm("Effacer toutes tes réponses ?")) {
      state = defaultState();
      goTo(1);
    }
  };
}

// ---------- Étape 6 : Menus ----------
let catalog = null;
const skipped = {}; // recettes déjà refusées par créneau (session)

function menuSignature() {
  const { people, kids, planning, store, ingredients, customLikes, customDislikes, cuisines, diets, balance, cookTime, budget } = state;
  const fridge = state.fridge.filter((f) => f.name.trim());
  return JSON.stringify({ people, kids, planning, store, ingredients, customLikes, customDislikes, cuisines, diets, balance, cookTime, budget, fridge });
}

function plainMeal(m) {
  const { _a, ...rest } = m;
  return rest;
}

async function loadCatalog() {
  if (catalog) return catalog;
  const bar = () => app.querySelector("#progress");
  catalog = await fetchCatalog((done, total) => {
    if (bar()) bar().textContent = `Recherche des recettes… ${Math.round((done / total) * 100)} %`;
  });
  return catalog;
}

// Traduit les aliments saisis à la main (FR -> EN) pour les retrouver dans les recettes
async function translateTerms(list) {
  const out = [];
  for (const t of list) {
    try { out.push((await translate(t, "fr", "en")).toLowerCase()); } catch (e) { /* tant pis */ }
  }
  return out;
}

async function buildCtx() {
  // les restes saisis hors dictionnaire sont traduits (puis mis en cache) pour les retrouver dans les recettes
  const unknownFridge = state.fridge.map((f) => f.name.trim()).filter((n) => n && !frToEn(n) && !Object.keys(INGREDIENT_PATTERNS).some((k) => normFr(k) === normFr(n)));
  const [likes, dislikes] = await Promise.all([translateTerms(state.customLikes), translateTerms(state.customDislikes), translateTerms(unknownFridge)]);
  return buildContext(state, likes, dislikes);
}

async function renderMenus() {
  if (state.menu && state.menuSig === menuSignature()) return drawMenus();
  app.innerHTML = `
    <section class="card">
      <h2>Création de tes menus…</h2>
      <p class="hint" id="progress">Recherche des recettes sur internet…</p>
    </section>`;
  try {
    const cat = await loadCatalog();
    const ctx = await buildCtx();
    const { menu, poolSize } = generateMenu(cat, ctx);
    state.menu = menu;
    state.menuMeals = {};
    Object.values(menu).forEach((id) => { state.menuMeals[id] = plainMeal(cat.find((m) => m.id === id)); });
    state.menuSig = menuSignature();
    state.menuGenId = Date.now();
    state.menuPool = poolSize;
    saveState();
    drawMenus();
  } catch (e) {
    app.innerHTML = `
      <section class="card">
        <h2>Oups, impossible de récupérer les recettes</h2>
        <p class="hint">Vérifie ta connexion internet puis réessaie. (${esc(e.message)})</p>
        <div class="nav">
          <button data-go="5">← Retour</button>
          <button class="primary" id="retry">Réessayer</button>
        </div>
      </section>`;
    app.querySelector("[data-go]").onclick = () => goTo(5);
    app.querySelector("#retry").onclick = () => renderMenus();
  }
}

function healthBadge(h) {
  if (h <= 1) return `<span class="badge healthy">🥗 Healthy</span>`;
  if (h <= 3) return `<span class="badge balanced">⚖️ Équilibré</span>`;
  return `<span class="badge treat">🍔 Plaisir</span>`;
}

function mealTitle(m) {
  return cachedTranslation(m.name) || m.name;
}

function mealHtml(slotKey, label, m, ctx, opts = {}) {
  const a = analyse(m);
  const why = reasons(m, ctx);
  const fromFridge = fridgeUses(m, ctx, false).map((f) => f.label);
  const cuisine = COUNTRY_FR[m.country] || m.country;
  const portions = ctx.portions;
  const translatedInstr = cachedTranslation("instr:" + m.id);
  const googleTr = m.source ? `https://translate.google.com/translate?sl=en&tl=fr&u=${encodeURIComponent(m.source)}` : "";
  return `
    <article class="meal" data-slot="${slotKey}">
      <img src="${esc(m.thumb)}/medium" alt="" loading="lazy">
      <div class="meal-body">
        <div class="meal-label">${label}</div>
        <h3 class="meal-title" data-title="${esc(m.id)}">${esc(mealTitle(m))}</h3>
        <div class="meta">
          <span>⏱ ≈ ${a.time} min</span>
          ${cuisine ? `<span>${esc(cuisine)}</span>` : ""}
          <span>${esc(CATEGORY_FR[m.cat] || m.cat)}</span>
          ${healthBadge(a.health)}
          <span>≈ ${(a.cost * ctx.factor).toFixed(2).replace(".", ",")} € / pers.</span>
        </div>
        ${fromFridge.length ? `<div class="why fridge">🧊 Utilise ton frigo : ${fromFridge.map(esc).join(", ")}</div>` : ""}
        ${why.length ? `<div class="why">👍 Tu aimes : ${why.map(esc).join(", ")}</div>` : ""}
        ${opts.readonly ? "" : `<div class="meal-actions">
          <button class="small" data-swap="${slotKey}">🔄 Changer</button>
        </div>`}
        <details>
          <summary>📖 Voir la recette</summary>
          <p class="hint">Recette d'origine (souvent pour 4 personnes). Toi : ${String(Math.round(portions * 10) / 10).replace(".", ",")} portions.</p>
          <ul class="ing">
            ${m.ing.map(([n, q]) => `<li><strong>${esc(ingredientFr(n))}</strong>${q ? " — " + esc(measureFr(q)) : ""}</li>`).join("")}
          </ul>
          <div class="instr" data-instr="${esc(m.id)}">${esc(translatedInstr || m.instr).replace(/\n+/g, "<br>")}</div>
          <div class="links">
            ${translatedInstr ? "" : `<button class="small" data-translate="${esc(m.id)}">🇫🇷 Traduire les étapes</button>`}
            ${m.source ? `<a href="${esc(m.source)}" target="_blank" rel="noopener">Recette originale ↗</a>` : ""}
            ${googleTr ? `<a href="${esc(googleTr)}" target="_blank" rel="noopener">Page traduite ↗</a>` : ""}
            ${m.youtube ? `<a href="${esc(m.youtube)}" target="_blank" rel="noopener">Vidéo ↗</a>` : ""}
          </div>
        </details>
      </div>
    </article>`;
}

function isSavedWeek() {
  return saved.some((w) => w.id === state.currentWeekId && w.genId === state.menuGenId);
}

async function drawMenus() {
  const ctx = buildContext(state, [], []);
  const portions = portionsOf(state);
  let total = 0;
  const days = DAYS.map((d) => {
    const items = MEALS.filter((m) => state.planning[d][m.id]).map((meal) => {
      const key = d + "-" + meal.id;
      const m = state.menuMeals[state.menu[key]];
      if (!m) return `<p class="hint">${meal.label} : aucune recette trouvée.</p>`;
      total += analyse(m).cost * ctx.factor * portions;
      return mealHtml(key, meal.label, m, ctx);
    });
    return items.length ? `<section class="card day"><h2>${d}</h2>${items.join("")}</section>` : "";
  }).join("");

  const ids = Object.values(state.menu);
  const repeats = ids.length - new Set(ids).size;
  const budget = Number(state.budget);
  app.innerHTML = `
    <section class="card">
      <h2>Tes menus de la semaine 🍽️</h2>
      <p class="hint">${ids.length} repas pour ${state.people} personne${state.people > 1 ? "s" : ""}, courses chez ${esc(storeName())}.
        Coût estimé : <strong>≈ ${Math.round(total)} €</strong>${budget ? ` pour un budget de ${budget} €${total > budget ? " ⚠️ un peu au-dessus" : " ✅"}` : ""}.</p>
      ${repeats ? `<p class="hint">⚠️ Peu de recettes correspondent à tous tes critères : certaines reviennent plusieurs fois.</p>` : ""}
      <div class="nav">
        <button data-go="5">← Récap</button>
        <button id="regen">🔀 Tout régénérer</button>
      </div>
      <button class="primary wide" data-validate>${isSavedWeek() ? "✅ Mettre à jour la semaine enregistrée" : "✅ Valider ces menus et faire la liste de courses"}</button>
    </section>
    ${days}
    <section class="card">
      <h2>Ces menus te conviennent ?</h2>
      <p class="hint">Change les repas qui ne te plaisent pas avec 🔄, puis valide : menus, recettes et liste de courses sont enregistrés dans 📚 Mes semaines.</p>
      <button class="primary wide" data-validate>${isSavedWeek() ? "✅ Mettre à jour la semaine enregistrée" : "✅ Valider et faire la liste de courses"}</button>
    </section>
    <p class="hint credits">Recettes : <a href="https://www.themealdb.com" target="_blank" rel="noopener">TheMealDB</a> (en anglais, traduction automatique MyMemory). Temps, coût et côté healthy/plaisir sont estimés automatiquement.</p>`;

  app.querySelectorAll("[data-go]").forEach((b) => { b.onclick = () => goTo(Number(b.dataset.go)); });
  app.querySelectorAll("[data-validate]").forEach((b) => {
    b.onclick = () => { const w = saveCurrentWeek(); openWeek(w.id, "courses"); };
  });
  app.querySelector("#regen").onclick = () => { state.menuSig = null; Object.keys(skipped).forEach((k) => delete skipped[k]); renderMenus(); };
  app.querySelectorAll("[data-swap]").forEach((b) => { b.onclick = () => swapMeal(b.dataset.swap, b); });
  app.querySelectorAll("[data-translate]").forEach((b) => { b.onclick = () => translateInstructions(b.dataset.translate, b); });

  translateTitles();
}

async function swapMeal(slotKey, btn) {
  btn.disabled = true;
  btn.textContent = "Recherche…";
  try {
    const cat = await loadCatalog();
    const ctx = await buildCtx();
    const pool = cat.filter((m) => eligible(m, ctx));
    const slotIdx = ctx.slots.findIndex((s) => s.key === slotKey);
    const slot = ctx.slots[slotIdx];
    const prevKey = slotIdx > 0 ? ctx.slots[slotIdx - 1].key : null;
    const prev = prevKey ? state.menuMeals[state.menu[prevKey]] : null;
    const current = state.menu[slotKey];
    skipped[slotKey] = skipped[slotKey] || new Set();
    skipped[slotKey].add(current);
    const used = new Set(Object.values(state.menu));
    // stock du frigo restant après les autres repas de la semaine
    resetFridge(ctx);
    ctx.slots.forEach((sl) => {
      const other = sl.key !== slotKey && state.menuMeals[state.menu[sl.key]];
      if (other) consumeFridge(other, ctx);
    });
    let meal = pickFor(slot, pool, ctx, used, prev, skipped[slotKey]);
    if (!meal) { skipped[slotKey] = new Set([current]); meal = pickFor(slot, pool, ctx, used, prev, skipped[slotKey]); }
    if (meal) {
      state.menu[slotKey] = meal.id;
      state.menuMeals[meal.id] = plainMeal(meal);
      // nettoie les recettes qui ne sont plus utilisées
      const inUse = new Set(Object.values(state.menu));
      Object.keys(state.menuMeals).forEach((id) => { if (!inUse.has(id)) delete state.menuMeals[id]; });
      saveState();
    }
    keepScroll(drawMenus);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "🔄 Changer (erreur, réessaie)";
  }
}

async function translateTitles(meals = state.menuMeals) {
  for (const m of Object.values(meals)) {
    if (cachedTranslation(m.name)) continue;
    try {
      const fr = await translate(m.name);
      app.querySelectorAll(`[data-title="${CSS.escape(m.id)}"]`).forEach((el) => { el.textContent = fr; });
    } catch (e) {
      return; // quota atteint ou hors ligne : on garde les titres en anglais
    }
  }
}

async function translateInstructions(id, btn) {
  const m = getMeal(id);
  if (!m) return;
  btn.disabled = true;
  btn.textContent = "Traduction…";
  try {
    const fr = await translateLong(m.instr);
    trLoad()["enfr:instr:" + id] = fr;
    trSave();
    app.querySelectorAll(`[data-instr="${CSS.escape(id)}"]`).forEach((el) => { el.innerHTML = esc(fr).replace(/\n+/g, "<br>"); });
    btn.remove();
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Traduction indisponible pour le moment (limite gratuite atteinte)";
  }
}

// ---------- Mes semaines (menus + listes enregistrés) ----------
const SAVED_KEY = "menus-saved-v1";

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch (e) { return []; }
}
let saved = loadSaved();

function persistSaved() {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
  } catch (e) {
    // stockage plein : on libère le cache du catalogue (il sera retéléchargé) et on réessaie
    try { localStorage.removeItem(CATALOG_KEY); localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch (err) {
      alert("Impossible d'enregistrer : la mémoire du navigateur est pleine. Supprime d'anciennes semaines.");
    }
  }
  updateSavedBtn();
}

const SETTINGS_KEYS = ["people", "kids", "planning", "store", "customStore", "ingredients", "customLikes", "customDislikes", "cuisines", "diets", "balance", "cookTime", "budget", "fridge"];

function settingsState(w) {
  return { ...defaultState(), ...JSON.parse(JSON.stringify(w.settings)) };
}

function storeNameOf(st) {
  if (st.store === "autre") return st.customStore || "Autre";
  const s = STORES.find((x) => x.id === st.store);
  return s ? s.name : "—";
}

function formatDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + " à " +
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function getMeal(id) {
  if (state.menuMeals[id]) return state.menuMeals[id];
  for (const w of saved) if (w.meals[id]) return w.meals[id];
  return null;
}

// Enregistre (ou met à jour) la semaine en cours : menus + recettes + liste de courses
function saveCurrentWeek() {
  const settings = {};
  SETTINGS_KEYS.forEach((k) => { settings[k] = JSON.parse(JSON.stringify(state[k])); });
  const byId = {};
  DAYS.forEach((d) => MEALS.forEach((meal) => {
    if (!state.planning[d][meal.id]) return;
    const id = state.menu[d + "-" + meal.id];
    const m = id && state.menuMeals[id];
    if (m) (byId[id] = byId[id] || { meal: m, slots: [] }).slots.push(d);
  }));
  const items = buildShoppingList(Object.values(byId), portionsOf(state), buildContext(state, [], []).fridge)
    .map(({ key, name, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }) => ({ key, name, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }));
  const meals = {};
  Object.keys(byId).forEach((id) => { meals[id] = state.menuMeals[id]; });

  let w = saved.find((x) => x.id === state.currentWeekId && x.genId === state.menuGenId);
  if (w) {
    Object.assign(w, { date: Date.now(), settings, menu: { ...state.menu }, meals, items });
  } else {
    const now = Date.now();
    w = {
      id: now.toString(36), genId: state.menuGenId, date: now,
      name: "Menus du " + new Date(now).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }),
      settings, menu: { ...state.menu }, meals, items, checked: {}, extra: [],
    };
    saved.unshift(w);
  }
  state.currentWeekId = w.id;
  saveState();
  persistSaved();
  return w;
}

function openWeek(id, tab = "menus") {
  state.view = { id, tab };
  goTo("week");
}

function updateSavedBtn() {
  const b = document.getElementById("savedBtn");
  if (!b) return;
  const inSaved = state.step === "saved" || state.step === "week";
  b.textContent = inSaved ? "← Créer des menus" : `📚 Mes semaines${saved.length ? " (" + saved.length + ")" : ""}`;
  b.classList.toggle("active", inSaved);
}

function startRename(w, onDone) {
  const name = prompt("Nouveau nom :", w.name);
  if (name && name.trim()) {
    w.name = name.trim();
    persistSaved();
  }
  onDone();
}

function renderSaved() {
  const cards = saved.map((w) => {
    const st = settingsState(w);
    const nMeals = Object.keys(w.menu).length;
    const thumbs = Object.values(w.meals).slice(0, 5).map((m) => `<img src="${esc(m.thumb)}/preview" alt="" loading="lazy">`).join("");
    const left = w.items.filter((it) => it.aisle !== "placard" && it.aisle !== "frigo" && !w.checked[it.key]).length;
    return `
      <section class="card week" data-open="${esc(w.id)}">
        <div class="week-head">
          <h2>${esc(w.name)}</h2>
          <div class="week-tools">
            <button class="small" data-rename="${esc(w.id)}" aria-label="Renommer">✏️ Renommer</button>
            <button class="small" data-delweek="${esc(w.id)}" aria-label="Supprimer">🗑</button>
          </div>
        </div>
        <p class="hint">Enregistré le ${formatDate(w.date)}</p>
        <p class="hint">${nMeals} repas · ${esc(storeNameOf(st))} · ${st.people} pers. · ${left ? left + " articles à acheter" : "courses terminées ✅"}</p>
        <div class="thumbs">${thumbs}</div>
      </section>`;
  }).join("");

  app.innerHTML = `
    <section class="card">
      <h2>📚 Mes semaines</h2>
      <p class="hint">Tes menus validés et leurs listes de courses. Touche une semaine pour l'ouvrir.</p>
      <button class="primary wide" id="newWeek">➕ Préparer une nouvelle semaine</button>
    </section>
    ${cards || `<p class="hint credits">Aucune semaine enregistrée pour l'instant : valide tes menus pour les retrouver ici.</p>`}`;

  app.querySelectorAll("[data-open]").forEach((c) => {
    c.onclick = (e) => { if (!e.target.closest("button")) openWeek(c.dataset.open); };
  });
  app.querySelectorAll("[data-rename]").forEach((b) => {
    b.onclick = () => startRename(saved.find((w) => w.id === b.dataset.rename), () => keepScroll(renderSaved));
  });
  app.querySelectorAll("[data-delweek]").forEach((b) => {
    b.onclick = () => {
      const w = saved.find((x) => x.id === b.dataset.delweek);
      if (!confirm(`Supprimer « ${w.name} » ?`)) return;
      saved = saved.filter((x) => x !== w);
      if (state.currentWeekId === w.id) state.currentWeekId = null;
      persistSaved();
      keepScroll(renderSaved);
    };
  });
  app.querySelector("#newWeek").onclick = () => {
    state.menu = null; state.menuMeals = {}; state.menuSig = null; state.currentWeekId = null;
    goTo(2);
  };
}

function renderWeek() {
  const w = saved.find((x) => x.id === (state.view && state.view.id));
  if (!w) return goTo("saved");
  const tab = state.view.tab === "courses" ? "courses" : "menus";
  app.innerHTML = `
    <section class="card">
      <button class="small" id="backSaved">← Mes semaines</button>
      <div class="week-head" style="margin-top:12px">
        <h2>${esc(w.name)}</h2>
        <button class="small" id="renameWeek">✏️ Renommer</button>
      </div>
      <p class="hint">Enregistré le ${formatDate(w.date)}</p>
      <div class="tabs" role="tablist">
        <button role="tab" class="${tab === "menus" ? "on" : ""}" data-tab="menus">🍽️ Menus</button>
        <button role="tab" class="${tab === "courses" ? "on" : ""}" data-tab="courses">🛒 Liste de courses</button>
      </div>
    </section>
    <div id="weekBody"></div>`;
  app.querySelector("#backSaved").onclick = () => goTo("saved");
  app.querySelector("#renameWeek").onclick = () => startRename(w, renderWeek);
  app.querySelectorAll("[data-tab]").forEach((b) => {
    b.onclick = () => { state.view.tab = b.dataset.tab; saveState(); renderWeek(); };
  });
  const body = app.querySelector("#weekBody");
  if (tab === "menus") renderWeekMenus(w, body); else renderWeekShopping(w, body);
}

function renderWeekMenus(w, body) {
  const st = settingsState(w);
  const ctx = buildContext(st, [], []);
  body.innerHTML = DAYS.map((d) => {
    const items = MEALS.filter((m) => w.menu[d + "-" + m.id]).map((meal) => {
      const m = w.meals[w.menu[d + "-" + meal.id]];
      return m ? mealHtml(d + "-" + meal.id, meal.label, m, ctx, { readonly: true }) : "";
    });
    return items.length ? `<section class="card day"><h2>${d}</h2>${items.join("")}</section>` : "";
  }).join("");
  body.querySelectorAll("[data-translate]").forEach((b) => { b.onclick = () => translateInstructions(b.dataset.translate, b); });
  translateTitles(w.meals);
}

function weekItems(w) {
  return [...w.items, ...w.extra.map((name) => ({ key: "perso:" + name, name, aisle: "autres", qtyText: "", recipes: [], custom: true }))];
}

function rawItemName(it) {
  if (it.custom) return it.name;
  const fr = ingredientFr(it.key);
  return fr !== it.key ? fr : ingredientFr(it.name);
}

function itemName(it) {
  const n = rawItemName(it);
  return n.charAt(0).toUpperCase() + n.slice(1);
}

function sortedAisle(items, aisleId) {
  return items.filter((it) => it.aisle === aisleId).sort((x, y) => itemName(x).localeCompare(itemName(y), "fr"));
}

function shoppingText(w, items) {
  const st = settingsState(w);
  const lines = [`🛒 ${w.name} – ${storeNameOf(st)} (${st.people} pers.)`];
  AISLES.forEach((a) => {
    const list = sortedAisle(items, a.id).filter((it) => !w.checked[it.key]);
    if (!list.length || a.id === "frigo") return;
    lines.push("", a.label.toUpperCase());
    list.forEach((it) => lines.push(`☐ ${itemName(it)}${it.qtyText ? " : " + it.qtyText : ""}`));
  });
  return lines.join("\n");
}

function renderWeekShopping(w, body) {
  const st = settingsState(w);
  const items = weekItems(w);
  const titleOf = (id) => (w.meals[id] ? mealTitle(w.meals[id]) : "");
  const toBuy = items.filter((it) => it.aisle !== "placard" && it.aisle !== "frigo");
  const countText = () => `${toBuy.length} articles · ${items.filter((it) => w.checked[it.key]).length} cochés`;
  const portions = String(Math.round(portionsOf(st) * 10) / 10).replace(".", ",");
  const rerender = () => keepScroll(() => renderWeekShopping(w, body));

  const sections = AISLES.map((a) => {
    const list = sortedAisle(items, a.id);
    if (!list.length) return "";
    return `
      <section class="card aisle ${a.id === "placard" ? "pantry" : ""}">
        <h2>${a.label}</h2>
        <ul class="shop">
          ${list.map((it) => `
            <li class="${w.checked[it.key] ? "checked" : ""}">
              <label>
                <input type="checkbox" data-key="${esc(it.key)}" ${w.checked[it.key] ? "checked" : ""}>
                <span class="shop-name" data-name="${esc(it.key)}">${esc(itemName(it))}</span>
                <span class="shop-qty">${esc(it.qtyText)}</span>
              </label>
              ${it.custom ? `<button class="small link" data-del="${esc(it.name)}" aria-label="Supprimer">✕</button>` : ""}
              ${it.fromFridge ? `<div class="shop-fridge">🧊 ${esc(it.fromFridge)} pris dans ton frigo (${esc(it.fridgeLabel)})</div>` : ""}
              ${it.fridgeNote ? `<div class="shop-fridge">🧊 Tu as ${esc(it.fridgeNote)} de « ${esc(it.fridgeLabel)} » au frigo : vérifie s'il en faut plus</div>` : ""}
              ${it.recipes.length ? `<div class="shop-for">${it.recipes.map((id) => esc(titleOf(id))).join(" · ")}</div>` : ""}
            </li>`).join("")}
        </ul>
      </section>`;
  }).join("");

  body.innerHTML = `
    <section class="card">
      <h2>🛒 Liste de courses</h2>
      <p class="hint">Chez <strong>${esc(storeNameOf(st))}</strong> · ${Object.keys(w.meals).length} recettes · quantités pour ${portions} portions par repas
        (les recettes d'origine sont prévues pour ${RECIPE_SERVINGS}).</p>
      <p class="total">${countText()}</p>
      <div class="planning-tools">
        <button class="small" id="copy">📋 Copier</button>
        ${navigator.share ? `<button class="small" id="share">📤 Partager</button>` : ""}
        <button class="small" id="print">🖨️ Imprimer</button>
        <button class="small" id="uncheck">↺ Tout décocher</button>
      </div>
      <div class="add-row">
        <input type="text" id="extra" placeholder="Ajouter un article (ex : papier toilette)">
        <button type="button" id="extraBtn">Ajouter</button>
      </div>
      <p class="hint" id="copied"></p>
    </section>
    ${sections}
    <p class="hint credits">Quantités calculées automatiquement à partir des recettes : vérifie les produits du placard avant de partir.</p>`;

  body.querySelectorAll("[data-key]").forEach((cb) => {
    cb.onchange = () => {
      if (cb.checked) w.checked[cb.dataset.key] = true; else delete w.checked[cb.dataset.key];
      cb.closest("li").classList.toggle("checked", cb.checked);
      persistSaved();
      body.querySelector(".total").textContent = countText();
    };
  });
  const addExtra = () => {
    const v = body.querySelector("#extra").value.trim();
    if (!v || w.extra.includes(v)) return;
    w.extra.push(v);
    persistSaved();
    rerender();
    body.querySelector("#extra").focus();
  };
  body.querySelector("#extraBtn").onclick = addExtra;
  body.querySelector("#extra").onkeydown = (e) => { if (e.key === "Enter") addExtra(); };
  body.querySelectorAll("[data-del]").forEach((b) => {
    b.onclick = () => {
      w.extra = w.extra.filter((x) => x !== b.dataset.del);
      delete w.checked["perso:" + b.dataset.del];
      persistSaved();
      rerender();
    };
  });
  body.querySelector("#copy").onclick = async () => {
    const text = shoppingText(w, items);
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (err) { /* ignore */ }
      ta.remove();
    }
    body.querySelector("#copied").textContent = "✅ Liste copiée (articles non cochés) : colle-la dans tes notes ou un message.";
  };
  const share = body.querySelector("#share");
  if (share) share.onclick = () => navigator.share({ title: w.name, text: shoppingText(w, items) }).catch(() => {});
  body.querySelector("#print").onclick = () => window.print();
  body.querySelector("#uncheck").onclick = () => { w.checked = {}; persistSaved(); rerender(); };

  translateItemNames(items);
}

// Traduit en français les ingrédients absents du dictionnaire (MyMemory, si le quota le permet)
async function translateItemNames(items) {
  for (const it of items) {
    const raw = rawItemName(it);
    if (it.custom || (raw !== it.name && raw !== it.key)) continue;
    try {
      const fr = await translate(it.key);
      app.querySelectorAll(`[data-name="${CSS.escape(it.key)}"]`).forEach((el) => { el.textContent = fr.charAt(0).toUpperCase() + fr.slice(1); });
    } catch (e) {
      return;
    }
  }
}

// ---------- Frigo (dans le récap) ----------
function fridgeRowHtml(f, i) {
  return `
    <div class="fridge-row" data-i="${i}">
      <input type="text" class="f-name" list="fridgeList" placeholder="Ex : Poulet" value="${esc(f.name)}" aria-label="Aliment">
      <input type="number" class="f-qty" min="0" step="any" placeholder="Qté" value="${esc(f.qty)}" aria-label="Quantité">
      <select class="f-unit" aria-label="Unité">
        ${Object.keys(FRIDGE_UNITS).map((u) => `<option value="${u}" ${f.unit === u ? "selected" : ""}>${u === "pièce(s)" ? "pièces" : u}</option>`).join("")}
      </select>
      <button type="button" class="small link" data-fdel="${i}" aria-label="Retirer">✕</button>
    </div>`;
}

function wireFridge() {
  app.querySelectorAll(".fridge-row").forEach((row) => {
    const i = Number(row.dataset.i);
    const upd = () => {
      state.fridge[i] = {
        name: row.querySelector(".f-name").value,
        qty: row.querySelector(".f-qty").value,
        unit: row.querySelector(".f-unit").value,
      };
      saveState();
    };
    row.querySelectorAll("input, select").forEach((el) => { el.oninput = upd; el.onchange = upd; });
  });
  app.querySelectorAll("[data-fdel]").forEach((b) => {
    b.onclick = () => {
      state.fridge.splice(Number(b.dataset.fdel), 1);
      saveState();
      keepScroll(renderRecap);
    };
  });
  app.querySelector("#fridgeAdd").onclick = () => {
    state.fridge.push({ name: "", qty: "", unit: "g" });
    saveState();
    keepScroll(renderRecap);
    const rows = app.querySelectorAll(".fridge-row .f-name");
    rows[rows.length - 1].focus();
  };
}

function render() {
  if (state.step === 7) state.step = state.currentWeekId ? "week" : 6; // ancienne étape « Courses »
  updateSteps();
  updateSavedBtn();
  ({ 1: renderPeople, 2: renderPlanning, 3: renderStore, 4: renderTastes, 5: renderRecap, 6: renderMenus, saved: renderSaved, week: renderWeek }[state.step] || renderPeople)();
}

let lastWizardStep = typeof state.step === "number" ? state.step : 1;
document.getElementById("savedBtn").onclick = () => {
  if (state.step === "saved" || state.step === "week") goTo(state.menu ? 6 : lastWizardStep);
  else { lastWizardStep = state.step; goTo("saved"); }
};

// Permet de cliquer sur les étapes déjà faites
document.querySelectorAll("#steps li").forEach((li) => {
  li.style.cursor = "pointer";
  li.onclick = () => {
    const n = Number(li.dataset.step);
    if (n < state.step) goTo(n);
  };
});

render();
