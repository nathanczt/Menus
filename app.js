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
    stepsV: 2,
    equipment: ["four", "micro-ondes", "mixeur"],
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
    preferFr: true, // 🇫🇷 privilégier les recettes en français
    budget: "",
    menu: null, // { "Lundi-soir": idRecette }
    menuMeals: {}, // idRecette -> recette (copie locale)
    menuSig: null,
    fridge: [], // restes : [{ name, qty, unit }]
    batch: false, // 🍱 dîner en double pour le midi du lendemain
    ratings: {}, // idRecette -> 1 (❤️ favori) ou -1 (👎 plus jamais)
    favMeals: {}, // copies des recettes favorites
    ratingTs: {}, // horodatage des notes (synchronisation)
    deletedWeeks: {}, // semaines supprimées (synchronisation)
    menuGenId: null, // identifiant de la génération de menus en cours
    currentWeekId: null, // semaine enregistrée correspondante
    view: null, // { id, tab } pour "Mes semaines"
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const raw0 = JSON.parse(raw);
      const st = { ...defaultState(), ...raw0 };
      // v2 : nouvelle étape « Équipement » en 2e position
      if (!raw0.stepsV) {
        if (st.step === 7) st.step = st.currentWeekId ? "week" : 6; // ancienne étape « Courses »
        if (typeof st.step === "number" && st.step >= 2) st.step++;
        st.stepsV = 2;
      }
      return st;
    }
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

function leftoverCount(st = state) {
  if (!st.batch) return 0;
  return DAYS.filter((d, i) => i > 0 && st.planning[d].midi && st.planning[DAYS[i - 1]].soir).length;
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

// ---------- Étape 2 : Équipement ----------
function renderEquipment() {
  const eq = state.equipment || [];
  app.innerHTML = `
    <section class="card">
      <h2>Quel équipement as-tu ?</h2>
      <p class="hint">Coche ce que tu as dans ta cuisine. Je ne te proposerai pas de recettes qui demandent un appareil que tu n'as pas (plaques et poêles sont supposées acquises).</p>
      <div class="equip">
        ${EQUIPMENT.map((e) => `
          <button type="button" class="equip-item ${eq.includes(e.id) ? "on" : ""}" data-eq="${e.id}" aria-pressed="${eq.includes(e.id)}">
            <span class="equip-ico">${e.icon}</span>
            <span class="equip-name">${e.label}</span>
          </button>`).join("")}
      </div>
      <div class="nav">
        <button id="prev">← Retour</button>
        <button class="primary" id="next">Suivant →</button>
      </div>
    </section>`;
  app.querySelectorAll("[data-eq]").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.eq;
      state.equipment = eq.includes(id) ? eq.filter((x) => x !== id) : [...eq, id];
      saveState();
      keepScroll(renderEquipment);
    };
  });
  app.querySelector("#prev").onclick = () => goTo(1);
  app.querySelector("#next").onclick = () => goTo(3);
}

// ---------- Étape 3 : Planning ----------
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

      <label class="batch">
        <input type="checkbox" id="batch" ${state.batch ? "checked" : ""}>
        <span><strong>🍱 Cuisiner en double</strong><br>
          <span class="hint">Le dîner est préparé en double quantité et sert aussi pour le midi du lendemain (quand les deux sont cochés).</span></span>
      </label>

      <p class="total">${n} repas à préparer cette semaine, soit ${n * state.people} portions${leftoverCount() ? ` · ${leftoverCount()} midi${leftoverCount() > 1 ? "s" : ""} avec les restes → ${n - leftoverCount()} recettes à cuisiner` : ""}.</p>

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
  app.querySelector("#batch").onchange = (e) => { state.batch = e.target.checked; saveState(); keepScroll(renderPlanning); };
  app.querySelector("#prev").onclick = () => goTo(2);
  app.querySelector("#next").onclick = () => goTo(4);
}

// ---------- Étape 4 : Magasin ----------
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
  app.querySelector("#prev").onclick = () => goTo(3);
  app.querySelector("#next").onclick = () => goTo(5);
}

// ---------- Étape 5 : Goûts ----------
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
      <label class="batch">
        <input type="checkbox" id="preferFr" ${state.preferFr !== false ? "checked" : ""}>
        <span><strong>🇫🇷 Privilégier les recettes en français</strong><br>
          <span class="hint">Recettes du Livre de cuisine de Wikibooks, mélangées aux recettes du monde (en anglais, traduites automatiquement).</span></span>
      </label>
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

  app.querySelector("#preferFr").onchange = (e) => { state.preferFr = e.target.checked; saveState(); };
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
  app.querySelector("#prev").onclick = () => goTo(4);
  app.querySelector("#next").onclick = () => goTo(6);
}

function keepScroll(fn) {
  const y = window.scrollY;
  fn();
  window.scrollTo(0, y);
}

// ---------- Étape 6 : Récap ----------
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

        <dt>Équipement</dt>
        <dd>${(state.equipment || []).length ? (state.equipment || []).map((id) => (EQUIPMENT.find((e) => e.id === id) || { label: id }).label).map(esc).join(", ") : "Plaques uniquement"} <button class="small" data-go="2">Modifier</button></dd>

        <dt>Repas</dt>
        <dd>${mealCount()} repas : ${meals.join(", ")} <button class="small" data-go="3">Modifier</button></dd>

        <dt>Magasin</dt>
        <dd>${esc(storeName())} <button class="small" data-go="4">Modifier</button></dd>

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
        <button data-go="5">← Modifier mes goûts</button>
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
  app.querySelector("#gen").onclick = () => { state.menuSig = null; goTo(7); };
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

// ---------- Étape 7 : Menus ----------
let catalog = null;
const skipped = {}; // recettes déjà refusées par créneau (session)

function menuSignature() {
  const { people, kids, planning, store, ingredients, customLikes, customDislikes, cuisines, diets, balance, cookTime, budget } = state;
  const fridge = state.fridge.filter((f) => f.name.trim());
  return JSON.stringify({ equipment: state.equipment, people, kids, planning, store, ingredients, customLikes, customDislikes, cuisines, diets, balance, cookTime, budget, fridge, batch: state.batch, preferFr: state.preferFr });
}

function plainMeal(m) {
  const { _a, ...rest } = m;
  return rest;
}

async function loadCatalog() {
  if (catalog) return catalog;
  const bar = () => app.querySelector("#progress");
  let pEn = 0, pFr = 0;
  const show = () => { if (bar()) bar().textContent = `Recherche des recettes sur internet… ${Math.round(((pEn + pFr) / 2) * 100)} %`; };
  const [en, fr] = await Promise.all([
    fetchCatalog((d, t) => { pEn = d / t; show(); }),
    fetchFrenchCatalog((d, t) => { pFr = d / t; show(); }).catch(() => []),
  ]);
  catalog = [...en, ...fr];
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
          <button data-go="6">← Retour</button>
          <button class="primary" id="retry">Réessayer</button>
        </div>
      </section>`;
    app.querySelector("[data-go]").onclick = () => goTo(6);
    app.querySelector("#retry").onclick = () => renderMenus();
  }
}

function healthBadge(h) {
  if (h <= 1) return `<span class="badge healthy">🥗 Healthy</span>`;
  if (h <= 3) return `<span class="badge balanced">⚖️ Équilibré</span>`;
  return `<span class="badge treat">🍔 Plaisir</span>`;
}

function mealTitle(m) {
  if (m.lang === "fr") return m.name;
  return cachedTranslation(m.name) || m.name;
}

function leftoverHtml(label, srcKey, src) {
  const [day] = srcKey.split("-");
  return `
    <article class="meal leftover">
      <img src="${esc(thumbOf(src))}" alt="" loading="lazy">
      <div class="meal-body">
        <div class="meal-label">${label} · 🍱 restes</div>
        <h3 class="meal-title" data-title="${esc(src.id)}">${esc(mealTitle(src))}</h3>
        <p class="hint">Les restes du ${day.toLowerCase()} soir : rien à cuisiner, juste à réchauffer.</p>
      </div>
    </article>`;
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
      <img src="${esc(thumbOf(m, "medium"))}" alt="" loading="lazy">
      <div class="meal-body">
        <div class="meal-label">${label}${opts.feeds ? " · 🍱 en double" : ""}</div>
        <h3 class="meal-title" data-title="${esc(m.id)}">${esc(mealTitle(m))}</h3>
        <div class="meta">
          <span>⏱ ≈ ${a.time} min</span>
          ${cuisine ? `<span>${esc(cuisine)}</span>` : ""}
          <span>${esc(CATEGORY_FR[m.cat] || m.cat)}</span>
          ${m.lang === "fr" ? `<span class="vf">🇫🇷 En français</span>` : ""}
          ${healthBadge(a.health)}
          <span>≈ ${(a.cost * ctx.factor).toFixed(2).replace(".", ",")} € / pers.</span>
        </div>
        ${fromFridge.length ? `<div class="why fridge">🧊 Utilise ton frigo : ${fromFridge.map(esc).join(", ")}</div>` : ""}
        ${why.length ? `<div class="why">👍 Tu aimes : ${why.map(esc).join(", ")}</div>` : ""}
        <div class="meal-actions">
          ${opts.readonly ? "" : `<button class="small" data-swap="${slotKey}">🔄 Changer</button>`}
          ${opts.movable === false ? "" : `<button class="small" data-move="${slotKey}">📅 Déplacer</button>`}
          <button class="small" data-cook="${esc(m.id)}" data-portions="${portions * (opts.feeds ? 2 : 1)}">👩‍🍳 Cuisiner</button>
          ${rateButtons(m.id)}
        </div>
        <details>
          <summary>📖 Voir la recette</summary>
          <p class="hint">Recette d'origine ${m.lang === "fr" ? "pour " + (m.servings || 4) : "souvent pour 4"} personnes. Toi : ${String(Math.round(portions * (opts.feeds ? 2 : 1) * 10) / 10).replace(".", ",")} portions${opts.feeds ? " (🍱 en double : la moitié pour demain midi)" : ""}.</p>
          <ul class="ing">
            ${ingredientList(m).map(([n, q]) => `<li><strong>${esc(n)}</strong>${q ? " — " + esc(q) : ""}</li>`).join("")}
          </ul>
          <div class="instr" data-instr="${esc(m.id)}">${esc(convertText(translatedInstr || m.instr)).replace(/\n+/g, "<br>")}</div>
          <div class="links">
            <button class="small primary" data-cook="${esc(m.id)}" data-portions="${portions * (opts.feeds ? 2 : 1)}">👩‍🍳 Mode cuisine</button>
            ${translatedInstr || m.lang === "fr" ? "" : `<button class="small" data-translate="${esc(m.id)}">🇫🇷 Traduire les étapes</button>`}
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
      const slot = ctx.slots.find((x) => x.key === key);
      if (slot && slot.leftoverOf) {
        const src = state.menuMeals[state.menu[slot.leftoverOf]];
        if (src) total += analyse(src).cost * ctx.factor * portions;
        return src ? leftoverHtml(meal.label, slot.leftoverOf, src) : "";
      }
      const m = state.menuMeals[state.menu[key]];
      if (!m) return `<p class="hint">${meal.label} : aucune recette trouvée.</p>`;
      total += analyse(m).cost * ctx.factor * portions;
      return mealHtml(key, meal.label, m, ctx, { feeds: slot && slot.feeds });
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
        <button data-go="6">← Récap</button>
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
    <p class="hint credits">Recettes : <a href="https://fr.wikibooks.org/wiki/Livre_de_cuisine" target="_blank" rel="noopener">Livre de cuisine de Wikibooks</a> (en français, CC BY-SA)
      et <a href="https://www.themealdb.com" target="_blank" rel="noopener">TheMealDB</a> (en anglais, traduction automatique MyMemory). Temps, coût et côté healthy/plaisir sont estimés automatiquement.</p>`;

  app.querySelectorAll("[data-go]").forEach((b) => { b.onclick = () => goTo(Number(b.dataset.go)); });
  app.querySelectorAll("[data-validate]").forEach((b) => {
    b.onclick = () => { const w = saveCurrentWeek(); openWeek(w.id, "courses"); };
  });
  app.querySelector("#regen").onclick = () => { state.menuSig = null; Object.keys(skipped).forEach((k) => delete skipped[k]); renderMenus(); };
  app.querySelectorAll("[data-swap]").forEach((b) => { b.onclick = () => swapMeal(b.dataset.swap, b); });
  app.querySelectorAll("[data-translate]").forEach((b) => { b.onclick = () => translateInstructions(b.dataset.translate, b); });
  const cooked = ctx.slots.filter((sl) => !sl.leftoverOf && state.menu[sl.key]).map((sl) => sl.key);
  app.querySelectorAll("[data-move]").forEach((b) => {
    b.onclick = () => openMovePanel(b.dataset.move, cooked, (k) => state.menuMeals[state.menu[k]], (other) => {
      const a = b.dataset.move;
      [state.menu[a], state.menu[other]] = [state.menu[other], state.menu[a]];
      saveState();
      keepScroll(drawMenus);
      toast("📅 Repas échangés");
    });
  });

  translateTitles();
}

function slotLabel(key) {
  const [day, mealId] = key.split("-");
  const meal = MEALS.find((m) => m.id === mealId);
  return `${day} ${meal ? meal.label.toLowerCase() : mealId}`;
}

// 📅 Déplacer : choisir avec quel autre repas de la semaine échanger le jour
function openMovePanel(slotKey, keys, mealAt, onPick) {
  const art = app.querySelector(`[data-slot="${CSS.escape(slotKey)}"]`);
  if (!art) return;
  const existing = art.querySelector(".alts");
  if (existing) { existing.remove(); if (existing.classList.contains("moves")) return; }
  const others = keys.filter((k) => k !== slotKey);
  art.querySelector(".meal-body").insertAdjacentHTML("beforeend", `
    <div class="alts moves">
      <div class="alts-head"><strong>Échanger avec quel repas ?</strong>
        <button class="small" data-close aria-label="Fermer">✕</button>
      </div>
      ${others.length ? others.map((k) => {
        const m = mealAt(k);
        return `<button class="alt" data-moveto="${k}">
          ${m ? `<img src="${esc(thumbOf(m))}" alt="" loading="lazy">` : ""}
          <span class="alt-text">
            <span class="alt-label">${esc(slotLabel(k))}</span>
            <span class="alt-title">${m ? esc(mealTitle(m)) : "—"}</span>
          </span>
        </button>`;
      }).join("") : `<p class="hint">Aucun autre repas à cuisiner cette semaine.</p>`}
    </div>`);
  const panel = art.querySelector(".moves");
  panel.querySelector("[data-close]").onclick = () => panel.remove();
  panel.querySelectorAll("[data-moveto]").forEach((x) => { x.onclick = () => onPick(x.dataset.moveto); });
}

// 🔄 Changer : propose plusieurs alternatives (plus rapide, plus healthy, moins chère, surprise)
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
    const current = state.menuMeals[state.menu[slotKey]];
    skipped[slotKey] = skipped[slotKey] || new Set();
    skipped[slotKey].add(current.id);
    const used = new Set(Object.values(state.menu));
    // stock du frigo restant après les autres repas de la semaine
    resetFridge(ctx);
    ctx.slots.forEach((sl) => {
      const other = sl.key !== slotKey && state.menuMeals[state.menu[sl.key]];
      if (other) consumeFridge(other, ctx);
    });

    let scored = pool.filter((m) => !used.has(m.id) && !skipped[slotKey].has(m.id)).map((m) => ({ m, a: analyse(m), s: score(m, ctx, slot, prev) }));
    if (scored.length < 4) { skipped[slotKey] = new Set([current.id]); scored = pool.filter((m) => m.id !== current.id && !used.has(m.id)).map((m) => ({ m, a: analyse(m), s: score(m, ctx, slot, prev) })); }
    scored.sort((x, y) => y.s - x.s);
    const cur = analyse(current);
    const taken = new Set();
    const pick = (fn) => { const hit = scored.find((x) => !taken.has(x.m.id) && fn(x)); if (hit) taken.add(hit.m.id); return hit; };
    const options = [
      ["⚡ Plus rapide", pick((x) => x.a.time <= cur.time - 10 || x.a.time <= cur.time * 0.7), (x) => `≈ ${x.a.time} min au lieu de ${cur.time}`],
      ["🥗 Plus healthy", pick((x) => x.a.health < cur.health), () => "plus léger"],
      ["💶 Moins chère", pick((x) => x.a.cost <= cur.cost * 0.85), (x) => `≈ ${(x.a.cost * ctx.factor).toFixed(2).replace(".", ",")} € / pers.`],
      ["🎲 Surprise", pick(() => true), () => "selon tes goûts"],
    ].filter(([, x]) => x);
    options.forEach(([, x]) => skipped[slotKey].add(x.m.id));

    const art = app.querySelector(`[data-slot="${CSS.escape(slotKey)}"]`);
    art.querySelector(".alts")?.remove();
    art.querySelector(".meal-body").insertAdjacentHTML("beforeend", `
      <div class="alts">
        <div class="alts-head"><strong>Par quoi remplacer ?</strong>
          <span><button class="small" data-more>🔁 Autres idées</button> <button class="small" data-close aria-label="Fermer">✕</button></span>
        </div>
        ${options.map(([label, x, sub], i) => `
          <button class="alt" data-alt="${i}">
            <img src="${esc(thumbOf(x.m))}" alt="" loading="lazy">
            <span class="alt-text">
              <span class="alt-label">${label}</span>
              <span class="alt-title" data-title="${esc(x.m.id)}">${esc(mealTitle(x.m))}</span>
              <span class="alt-sub">${esc(sub(x))} · ${healthBadge(x.a.health)}</span>
            </span>
          </button>`).join("")}
      </div>`);
    btn.disabled = false;
    btn.textContent = "🔄 Changer";
    const alts = art.querySelector(".alts");
    alts.querySelector("[data-close]").onclick = () => alts.remove();
    alts.querySelector("[data-more]").onclick = () => swapMeal(slotKey, btn);
    alts.querySelectorAll("[data-alt]").forEach((b) => {
      b.onclick = () => {
        const meal = options[Number(b.dataset.alt)][1].m;
        state.menu[slotKey] = meal.id;
        state.menuMeals[meal.id] = plainMeal(meal);
        const inUse = new Set(Object.values(state.menu));
        Object.keys(state.menuMeals).forEach((id) => { if (!inUse.has(id)) delete state.menuMeals[id]; });
        saveState();
        keepScroll(drawMenus);
      };
    });
    translateTitles(Object.fromEntries(options.map(([, x]) => [x.m.id, x.m])));
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "🔄 Changer (erreur, réessaie)";
  }
}

async function translateTitles(meals = state.menuMeals) {
  for (const m of Object.values(meals)) {
    if (m.lang === "fr" || cachedTranslation(m.name)) continue;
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
    const fr = await translateLong(convertText(m.instr));
    trLoad()["enfr:instr:" + id] = fr;
    trSave();
    app.querySelectorAll(`[data-instr="${CSS.escape(id)}"]`).forEach((el) => { el.innerHTML = esc(convertText(fr)).replace(/\n+/g, "<br>"); });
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
  if (typeof scheduleSync === "function") scheduleSync();
}

const SETTINGS_KEYS = ["equipment", "people", "kids", "planning", "store", "customStore", "ingredients", "customLikes", "customDislikes", "cuisines", "diets", "balance", "cookTime", "budget", "fridge", "batch", "preferFr"];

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
  if (state.favMeals[id]) return state.favMeals[id];
  for (const w of saved) if (w.meals[id]) return w.meals[id];
  return null;
}

// Enregistre (ou met à jour) la semaine en cours : menus + recettes + liste de courses
function saveCurrentWeek() {
  const settings = {};
  SETTINGS_KEYS.forEach((k) => { settings[k] = JSON.parse(JSON.stringify(state[k])); });
  const wctx = buildContext(state, [], []);
  const fullMenu = {};
  const leftovers = {};
  const byId = {};
  DAYS.forEach((d) => MEALS.forEach((meal) => {
    if (!state.planning[d][meal.id]) return;
    const key = d + "-" + meal.id;
    const slot = wctx.slots.find((x) => x.key === key);
    const id = state.menu[slot && slot.leftoverOf ? slot.leftoverOf : key];
    const m = id && state.menuMeals[id];
    if (m) (byId[id] = byId[id] || { meal: m, slots: [] }).slots.push(d);
    if (id) fullMenu[key] = id;
    if (slot && slot.leftoverOf) leftovers[key] = slot.leftoverOf;
  }));
  const items = buildShoppingList(Object.values(byId), portionsOf(state), buildContext(state, [], []).fridge)
    .map(({ key, name, frName, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }) => ({ key, name, frName, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }));
  const itemsV = ITEMS_V;
  const meals = {};
  Object.keys(byId).forEach((id) => { meals[id] = state.menuMeals[id]; });

  let w = saved.find((x) => x.id === state.currentWeekId && x.genId === state.menuGenId);
  if (w) {
    Object.assign(w, { date: Date.now(), updated: Date.now(), settings, menu: fullMenu, leftovers, meals, items, itemsV });
  } else {
    const now = Date.now();
    w = {
      id: now.toString(36), genId: state.menuGenId, date: now,
      name: "Menus du " + new Date(now).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }),
      updated: now, settings, menu: fullMenu, leftovers, meals, items, itemsV, checked: {}, extra: [],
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
    w.updated = Date.now();
    persistSaved();
  }
  onDone();
}

// ---------- Synchronisation (voir sync.js) ----------
function getLocalDoc() {
  return { v: 1, weeks: saved, deleted: state.deletedWeeks, ratings: state.ratings, ratingTs: state.ratingTs, favMeals: state.favMeals };
}

function applyDoc(doc) {
  saved = doc.weeks;
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch (e) { /* plein */ }
  state.deletedWeeks = doc.deleted;
  state.ratings = doc.ratings;
  state.ratingTs = doc.ratingTs;
  state.favMeals = doc.favMeals;
  saveState();
  updateSavedBtn();
}

function onSyncApplied() {
  // rafraîchit l'écran si on regarde des données synchronisées (sans voler la saisie en cours)
  const typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox";
  if (!typing && (state.step === "saved" || state.step === "week") && !document.querySelector(".cook")) keepScroll(render);
}

function syncStatusText() {
  const c = syncConf();
  if (!c) return "Désactivée";
  if (c.status === "error") return "⚠️ " + (c.error || "Erreur");
  if (!c.last) return "Connexion…";
  const s = Math.round((Date.now() - c.last) / 1000);
  return "✅ Synchronisé " + (s < 60 ? "à l'instant" : "il y a " + Math.round(s / 60) + " min");
}

function updateSyncBadge() {
  const el = document.getElementById("syncStatus");
  if (el) el.textContent = syncStatusText();
}

function syncCardHtml() {
  const c = syncConf();
  return `
    <section class="card sync">
      <h2>🔄 Synchroniser et partager</h2>
      <p class="hint">Retrouve tes semaines, tes listes cochées et tes favoris sur tous tes appareils, et partage-les avec ton foyer.
        Les données sont gardées dans un fichier privé (Gist) de ton compte GitHub, gratuit.</p>
      <p class="sync-status">État : <strong id="syncStatus">${esc(syncStatusText())}</strong></p>
      ${c ? `
        <div class="planning-tools">
          <button class="small primary" id="syncNow">🔄 Synchroniser maintenant</button>
          <button class="small" id="syncInvite">👪 Copier le lien d'invitation</button>
          <button class="small" id="syncOff">Désactiver sur cet appareil</button>
        </div>
        <p class="hint" id="syncMsg">Le lien d'invitation permet à un proche (ou à ton autre appareil) de rejoindre la synchro en un clic.
          Il contient ta clé : ne l'envoie qu'à des personnes de confiance.</p>` : `
        <details>
          <summary>Activer la synchronisation (2 minutes)</summary>
          <ol class="sync-steps">
            <li>Ouvre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → nouvelle clé d'accès ↗</a></li>
            <li>Nom : « Menus », expiration au choix (ex : 1 an).</li>
            <li>Dans <strong>Permissions → Account permissions → Gists</strong>, choisis <strong>Read and write</strong>. Rien d'autre.</li>
            <li>Clique sur <strong>Generate token</strong>, copie la clé et colle-la ici :</li>
          </ol>
          <div class="add-row">
            <input type="password" id="syncToken" placeholder="github_pat_…" autocomplete="off">
            <button class="primary" id="syncOn">Activer</button>
          </div>
          <p class="hint">Sur ton autre appareil ou chez un proche : colle la même clé, ou utilise le lien d'invitation (proposé une fois activé).</p>
          <p class="hint" id="syncMsg"></p>
        </details>`}
    </section>`;
}

function wireSyncCard() {
  const on = app.querySelector("#syncOn");
  if (on) on.onclick = async () => {
    const token = app.querySelector("#syncToken").value.trim();
    if (!token) return;
    on.disabled = true; on.textContent = "Connexion…";
    try {
      await connectSync(token);
      await runSync();
      toast("✅ Synchronisation activée");
      keepScroll(renderSaved);
    } catch (e) {
      app.querySelector("#syncMsg").textContent = "⚠️ " + e.message;
      on.disabled = false; on.textContent = "Activer";
    }
  };
  const now = app.querySelector("#syncNow");
  if (now) now.onclick = async () => { now.disabled = true; await runSync(); now.disabled = false; keepScroll(renderSaved); };
  const inv = app.querySelector("#syncInvite");
  if (inv) inv.onclick = async () => {
    const link = inviteLink(syncConf());
    try { await navigator.clipboard.writeText(link); app.querySelector("#syncMsg").textContent = "✅ Lien copié : envoie-le à ton proche (ou ouvre-le sur ton autre appareil)."; }
    catch (e) { prompt("Copie ce lien :", link); }
  };
  const off = app.querySelector("#syncOff");
  if (off) off.onclick = () => {
    if (!confirm("Désactiver la synchronisation sur cet appareil ? Tes données restent sur l'appareil et dans le Gist.")) return;
    setSyncConf(null);
    keepScroll(renderSaved);
  };
}

// ---------- Favoris & notes ----------
function rateButtons(id) {
  const r = state.ratings[id] || 0;
  return `
    <button class="small rate ${r === 1 ? "on-fav" : ""}" data-rate="${esc(id)}" data-val="1" aria-pressed="${r === 1}" title="Favori : reviendra plus souvent">${r === 1 ? "❤️ Favori" : "🤍 Favori"}</button>
    <button class="small rate ${r === -1 ? "on-ban" : ""}" data-rate="${esc(id)}" data-val="-1" aria-pressed="${r === -1}" title="Ne plus jamais proposer">👎${r === -1 ? " Écartée" : ""}</button>`;
}

function setRating(id, val) {
  if (state.ratings[id] === val) delete state.ratings[id]; else state.ratings[id] = val;
  if (state.ratings[id] === 1) { const m = getMeal(id); if (m) state.favMeals[id] = m; } else delete state.favMeals[id];
  state.ratingTs[id] = Date.now();
  saveState();
  if (typeof scheduleSync === "function") scheduleSync();
}

// délégation : marche sur tous les écrans (menus, semaines, favoris)
app.addEventListener("click", (e) => {
  const c = e.target.closest("[data-cook]");
  if (c) { const m = getMeal(c.dataset.cook); if (m) openCook(m, Number(c.dataset.portions) || portionsOf(state)); return; }
  const b = e.target.closest("[data-rate]");
  if (!b) return;
  const id = b.dataset.rate;
  setRating(id, Number(b.dataset.val));
  app.querySelectorAll(`.meal-actions`).forEach((box) => {
    box.querySelectorAll(`[data-rate="${CSS.escape(id)}"]`).forEach((btn) => btn.remove());
  });
  app.querySelectorAll(`.meal`).forEach((art) => {
    const actions = art.querySelector(".meal-actions");
    const title = art.querySelector("[data-title]");
    if (title && title.dataset.title === id && actions) actions.insertAdjacentHTML("beforeend", rateButtons(id));
  });
  if (state.ratings[id] === -1 && state.step === 7) toast("👎 Cette recette ne te sera plus proposée. Touche 🔄 Changer pour la remplacer.");
  if (state.ratings[id] === 1) toast("❤️ Ajoutée aux favoris : elle reviendra plus souvent.");
});

function toast(msg) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 3200);
}

function favoritesHtml() {
  const favs = Object.values(state.favMeals).filter((m) => state.ratings[m.id] === 1);
  const banned = Object.keys(state.ratings).filter((id) => state.ratings[id] === -1).length;
  if (!favs.length && !banned) return "";
  const ctx = buildContext(state, [], []);
  return `
    <section class="card">
      <h2>❤️ Mes recettes favorites</h2>
      <p class="hint">${favs.length ? `${favs.length} favorite${favs.length > 1 ? "s" : ""} : elles reviennent plus souvent dans tes menus.` : "Aucun favori pour l'instant : touche 🤍 sur une recette."}
        ${banned ? ` ${banned} recette${banned > 1 ? "s" : ""} écartée${banned > 1 ? "s" : ""} (👎).` : ""}</p>
      ${favs.map((m) => mealHtml("fav-" + m.id, "Favori", m, ctx, { readonly: true })).join("")}
      ${banned ? `<button class="small" id="unban">↺ Ne plus écarter les recettes 👎</button>` : ""}
    </section>`;
}

function renderSaved() {
  const cards = saved.map((w) => {
    const st = settingsState(w);
    const nMeals = Object.keys(w.menu).length;
    const thumbs = Object.values(w.meals).slice(0, 5).map((m) => `<img src="${esc(thumbOf(m))}" alt="" loading="lazy">`).join("");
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
    ${cards || `<p class="hint credits">Aucune semaine enregistrée pour l'instant : valide tes menus pour les retrouver ici.</p>`}
    ${favoritesHtml()}
    ${syncCardHtml()}`;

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
      state.deletedWeeks[w.id] = Date.now();
      if (state.currentWeekId === w.id) state.currentWeekId = null;
      saveState();
      persistSaved();
      keepScroll(renderSaved);
    };
  });
  wireSyncCard();
  const unban = app.querySelector("#unban");
  if (unban) unban.onclick = () => {
    Object.keys(state.ratings).forEach((id) => { if (state.ratings[id] === -1) { delete state.ratings[id]; state.ratingTs[id] = Date.now(); } });
    saveState();
    scheduleSync();
    keepScroll(renderSaved);
  };
  app.querySelectorAll("[data-translate]").forEach((b) => { b.onclick = () => translateInstructions(b.dataset.translate, b); });
  app.querySelector("#newWeek").onclick = () => {
    state.menu = null; state.menuMeals = {}; state.menuSig = null; state.currentWeekId = null;
    goTo(3);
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
      const key = d + "-" + meal.id;
      const m = w.meals[w.menu[key]];
      if (!m) return "";
      const lo = w.leftovers && w.leftovers[key];
      if (lo) return leftoverHtml(meal.label, lo, m);
      const feeds = w.leftovers && Object.values(w.leftovers).includes(key);
      return mealHtml(key, meal.label, m, ctx, { readonly: true, feeds });
    });
    return items.length ? `<section class="card day"><h2>${d}</h2>${items.join("")}</section>` : "";
  }).join("");
  body.querySelectorAll("[data-translate]").forEach((b) => { b.onclick = () => translateInstructions(b.dataset.translate, b); });
  const lo = w.leftovers || {};
  const cooked = DAYS.flatMap((d) => MEALS.map((m) => d + "-" + m.id)).filter((k) => w.menu[k] && !lo[k]);
  body.querySelectorAll("[data-move]").forEach((b) => {
    b.onclick = () => openMovePanel(b.dataset.move, cooked, (k) => w.meals[w.menu[k]], (other) => {
      const a = b.dataset.move;
      [w.menu[a], w.menu[other]] = [w.menu[other], w.menu[a]];
      Object.keys(lo).forEach((k) => { w.menu[k] = w.menu[lo[k]]; }); // les restes suivent le plat
      // la liste change si un plat passe sur / quitte un dîner « en double »
      rebuildWeekItems(w);
      w.updated = Date.now();
      if (state.currentWeekId === w.id && w.genId === state.menuGenId && state.menu) {
        // garde l'étape Menus alignée avec la semaine enregistrée
        const ctx2 = buildContext(state, [], []);
        ctx2.slots.forEach((sl) => { if (!sl.leftoverOf && w.menu[sl.key]) state.menu[sl.key] = w.menu[sl.key]; });
        saveState();
      }
      persistSaved();
      scheduleSync();
      keepScroll(() => renderWeekMenus(w, body));
      toast("📅 Repas échangés · liste de courses à jour");
    });
  });
  translateTitles(w.meals);
}

function weekItems(w) {
  return [...w.items, ...w.extra.map((name) => ({ key: "perso:" + name, name, aisle: "autres", qtyText: "", recipes: [], custom: true }))];
}

function rawItemName(it) {
  if (it.custom) return it.name;
  if (it.frName && it.frName.split(/\s+/).length <= 4 && !/\b(ou|pas|plus|selon)\b/i.test(it.frName)) return it.frName;
  if (it.frName && ingredientFr(it.key) === it.key) return it.frName;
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

// Recalcule la liste d'une semaine enregistrée (les cases cochées sont gardées : même clé d'article)
const ITEMS_V = 2;
function rebuildWeekItems(w) {
  const byId = {};
  Object.keys(w.menu).forEach((k) => { const id = w.menu[k]; if (w.meals[id]) (byId[id] = byId[id] || { meal: w.meals[id], slots: [] }).slots.push(k); });
  const st = settingsState(w);
  w.items = buildShoppingList(Object.values(byId), portionsOf(st), buildContext(st, [], []).fridge)
    .map(({ key, name, frName, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }) => ({ key, name, frName, aisle, qtyText, recipes, fromFridge, fridgeNote, fridgeLabel }));
  w.itemsV = ITEMS_V;
}

function renderWeekShopping(w, body) {
  if ((w.itemsV || 1) < ITEMS_V && w.meals && w.menu) {
    try { rebuildWeekItems(w); persistSaved(); } catch (e) { /* garde l'ancienne liste */ }
  }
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
      w.checkTs = w.checkTs || {};
      w.checkTs[cb.dataset.key] = Date.now();
      cb.closest("li").classList.toggle("checked", cb.checked);
      persistSaved();
      body.querySelector(".total").textContent = countText();
    };
  });
  const addExtra = () => {
    const v = body.querySelector("#extra").value.trim();
    if (!v || w.extra.includes(v)) return;
    w.extra.push(v);
    w.extraTs = w.extraTs || {};
    w.extraTs[v] = Date.now();
    persistSaved();
    rerender();
    body.querySelector("#extra").focus();
  };
  body.querySelector("#extraBtn").onclick = addExtra;
  body.querySelector("#extra").onkeydown = (e) => { if (e.key === "Enter") addExtra(); };
  body.querySelectorAll("[data-del]").forEach((b) => {
    b.onclick = () => {
      w.extra = w.extra.filter((x) => x !== b.dataset.del);
      w.extraRemoved = w.extraRemoved || {};
      w.extraRemoved[b.dataset.del] = Date.now();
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
  body.querySelector("#uncheck").onclick = () => {
    w.checkTs = w.checkTs || {};
    Object.keys(w.checked).forEach((k) => { w.checkTs[k] = Date.now(); });
    w.checked = {};
    persistSaved();
    rerender();
  };

  translateItemNames(items);
}

// Traduit en français les ingrédients absents du dictionnaire (MyMemory, si le quota le permet)
async function translateItemNames(items) {
  for (const it of items) {
    const raw = rawItemName(it);
    if (it.custom || it.frName || (raw !== it.name && raw !== it.key)) continue;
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
  updateSteps();
  updateSavedBtn();
  ({ 1: renderPeople, 2: renderEquipment, 3: renderPlanning, 4: renderStore, 5: renderTastes, 6: renderRecap, 7: renderMenus, saved: renderSaved, week: renderWeek }[state.step] || renderPeople)();
}

let lastWizardStep = typeof state.step === "number" ? state.step : 1;
document.getElementById("savedBtn").onclick = () => {
  if (state.step === "saved" || state.step === "week") goTo(state.menu ? 7 : lastWizardStep);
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

// ---------- Synchro : lien d'invitation, puis synchro régulière ----------
(async () => {
  const invite = readInviteFromHash();
  if (invite) {
    try {
      await connectSync(invite.token, invite.gistId);
      toast("👪 Tu as rejoint la synchronisation du foyer !");
    } catch (e) { toast("⚠️ Lien d'invitation invalide : " + e.message); }
  }
  if (syncConf()) runSync();
})();
setInterval(() => { if (document.visibilityState === "visible" && syncConf()) runSync(); }, 20000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && syncConf()) runSync(); });
window.addEventListener("online", () => { if (syncConf()) runSync(); });

// ---------- Hors ligne ----------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
function updateOnline() {
  let bar = document.getElementById("offline");
  if (navigator.onLine) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "offline";
    bar.textContent = "📴 Hors ligne : tes semaines enregistrées et tes listes restent disponibles.";
    document.body.prepend(bar);
  }
}
window.addEventListener("online", updateOnline);
window.addEventListener("offline", updateOnline);
updateOnline();
