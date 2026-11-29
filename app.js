// Menus – assistant de courses
// Étapes : 1. Foyer  2. Planning  3. Magasin  4. Goûts  5. Récap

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

function goTo(step) {
  state.step = step;
  saveState();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateSteps() {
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
      <h2>Prochaine étape</h2>
      <p class="hint">Bientôt : génération des menus de la semaine et de la liste de courses adaptée à ${esc(storeName())}.</p>
    </section>`;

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

function render() {
  updateSteps();
  ({ 1: renderPeople, 2: renderPlanning, 3: renderStore, 4: renderTastes, 5: renderRecap }[state.step] || renderPeople)();
}

// Permet de cliquer sur les étapes déjà faites
document.querySelectorAll("#steps li").forEach((li) => {
  li.style.cursor = "pointer";
  li.onclick = () => {
    const n = Number(li.dataset.step);
    if (n < state.step) goTo(n);
  };
});

render();
