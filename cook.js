// Mode cuisine : étapes en grand une par une, minuteurs, écran qui reste allumé.

const cook = { meal: null, steps: [], i: 0, timers: [], wake: null, el: null, tick: null };

// Découpe les instructions en étapes lisibles
function splitSteps(text) {
  let t = String(text || "").replace(/\r/g, "").trim();
  let parts = t.split(/\n+/).map((x) => x.trim())
    .filter((x) => x && !/^(step|étape)\s*\d+[:.]?$/i.test(x) && !/^\d+[.)]?$/.test(x));
  parts = parts.map((x) => x.replace(/^(step|étape)\s*\d+[:.)-]?\s*/i, "").replace(/^\d+[.)]\s+/, ""));
  // un seul gros paragraphe : on regroupe les phrases par 2
  if (parts.length <= 2 && t.length > 400) {
    const sentences = t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/);
    parts = [];
    let cur = "";
    sentences.forEach((s) => {
      if ((cur + " " + s).length > 240 && cur) { parts.push(cur.trim()); cur = s; } else cur += " " + s;
    });
    if (cur.trim()) parts.push(cur.trim());
  }
  return parts.filter((x) => x.length > 2);
}

// Repère les durées dans une étape : "10 minutes", "1 hour", "45 min", "2 heures"…
function findDurations(step) {
  const out = [];
  const re = /(\d+(?:[.,]\d+)?|an?|one|une?|deux|two)(?:\s*(?:-|to|à|–|ou|or)\s*(\d+(?:[.,]\d+)?))?\s*(minutes?|mins?|min|hours?|hrs?|heures?|h)\b/gi;
  let m;
  while ((m = re.exec(step))) {
    const words = { a: 1, an: 1, one: 1, un: 1, une: 1, deux: 2, two: 2 };
    const n = Number(String(m[2] || m[1]).replace(",", ".")) || words[m[1].toLowerCase()] || 0;
    const isHour = /^(h|hours?|hrs?|heures?)$/i.test(m[3]);
    const secs = Math.round(n * (isHour ? 3600 : 60));
    if (secs > 0 && secs <= 6 * 3600 && !out.some((o) => o.secs === secs)) out.push({ secs, label: isHour ? `${String(n).replace(".", ",")} h` : `${n} min` });
  }
  return out;
}

function fmtTime(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
}

async function keepAwake() {
  try { if ("wakeLock" in navigator) cook.wake = await navigator.wakeLock.request("screen"); } catch (e) { /* refusé */ }
}
document.addEventListener("visibilitychange", () => {
  if (cook.el && document.visibilityState === "visible") keepAwake();
});

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.32);
    });
  } catch (e) { /* pas de son */ }
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
}

function startTimer(secs, label) {
  cook.timers.push({ id: Date.now() + Math.random(), label, end: Date.now() + secs * 1000, done: false });
  renderTimers();
}

function renderTimers() {
  if (!cook.el) return;
  const bar = cook.el.querySelector(".cook-timers");
  const now = Date.now();
  bar.innerHTML = cook.timers.map((t) => {
    const left = Math.max(0, Math.round((t.end - now) / 1000));
    return `<span class="timer ${left === 0 ? "ring" : ""}">⏱ ${esc(t.label)} · <strong>${left ? fmtTime(left) : "Terminé !"}</strong>
      <button class="small link" data-tstop="${t.id}" aria-label="Arrêter">✕</button></span>`;
  }).join("");
  bar.querySelectorAll("[data-tstop]").forEach((b) => {
    b.onclick = () => { cook.timers = cook.timers.filter((t) => String(t.id) !== b.dataset.tstop); renderTimers(); };
  });
}

function tickTimers() {
  const now = Date.now();
  cook.timers.forEach((t) => {
    if (!t.done && t.end <= now) {
      t.done = true;
      beep();
      if (typeof toast === "function") toast(`⏰ Minuteur « ${t.label} » terminé !`);
    }
  });
  renderTimers();
}

function openCook(meal, portions) {
  closeCook(true);
  const instr = (typeof cachedTranslation === "function" && cachedTranslation("instr:" + meal.id)) || meal.instr;
  cook.meal = meal;
  cook.portions = portions;
  cook.steps = splitSteps(convertText(instr));
  cook.i = 0;
  cook.el = document.createElement("div");
  cook.el.className = "cook";
  cook.el.setAttribute("role", "dialog");
  cook.el.setAttribute("aria-modal", "true");
  cook.el.innerHTML = `
    <div class="cook-top">
      <button class="small" data-cclose>✕ Fermer</button>
      <span class="cook-title">${esc(typeof mealTitle === "function" ? mealTitle(meal) : meal.name)}</span>
    </div>
    <div class="cook-timers"></div>
    <div class="cook-body"></div>
    <div class="cook-nav">
      <button data-cprev>← Précédent</button>
      <span class="cook-progress"></span>
      <button class="primary" data-cnext>Suivant →</button>
    </div>`;
  document.body.appendChild(cook.el);
  document.body.classList.add("cooking");
  cook.el.querySelector("[data-cclose]").onclick = () => closeCook();
  cook.el.querySelector("[data-cprev]").onclick = () => { if (cook.i > 0) { cook.i--; drawCook(); } };
  cook.el.querySelector("[data-cnext]").onclick = () => {
    if (cook.i < cook.steps.length) { cook.i++; drawCook(); } else closeCook();
  };
  // glisser à gauche / à droite
  let x0 = null;
  cook.el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  cook.el.addEventListener("touchend", (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 60) cook.el.querySelector(dx < 0 ? "[data-cnext]" : "[data-cprev]").click();
    x0 = null;
  });
  keepAwake();
  cook.tick = setInterval(tickTimers, 1000);
  drawCook();
}

function drawCook() {
  const body = cook.el.querySelector(".cook-body");
  const total = cook.steps.length;
  const m = cook.meal;
  if (cook.i === 0) {
    const p = String(Math.round(cook.portions * 10) / 10).replace(".", ",");
    body.innerHTML = `
      <div class="cook-step-label">Avant de commencer · ingrédients</div>
      <p class="hint">Recette d'origine pour ${m.servings || "~4"} personnes · toi : ${p} portions.</p>
      <ul class="cook-ing">
        ${ingredientList(m).map(([n, q], k) => `<li><label><input type="checkbox" data-ci="${k}">
          <span><strong>${esc(n)}</strong>${q ? " — " + esc(q) : ""}</span></label></li>`).join("")}
      </ul>
      ${typeof cachedTranslation === "function" && !cachedTranslation("instr:" + m.id) && m.lang !== "fr"
        ? `<button class="small" data-ctr>🇫🇷 Traduire les étapes</button>` : ""}`;
    const tr = body.querySelector("[data-ctr]");
    if (tr) tr.onclick = async () => {
      tr.disabled = true; tr.textContent = "Traduction…";
      try {
        const fr = await translateLong(convertText(m.instr));
        trLoad()["enfr:instr:" + m.id] = fr; trSave();
        cook.steps = splitSteps(convertText(fr));
        tr.textContent = "✅ Étapes traduites";
      } catch (e) { tr.textContent = "Traduction indisponible pour le moment"; }
    };
  } else {
    const step = cook.steps[cook.i - 1];
    const durations = findDurations(step);
    body.innerHTML = `
      <div class="cook-step-label">Étape ${cook.i} sur ${total}</div>
      <p class="cook-step">${esc(step)}</p>
      ${durations.length ? `<div class="cook-timer-btns">${durations.map((d) => `<button class="primary" data-cstart="${d.secs}" data-clabel="${esc(d.label)}">⏱ Lancer ${esc(d.label)}</button>`).join("")}</div>` : ""}`;
    body.querySelectorAll("[data-cstart]").forEach((b) => {
      b.onclick = () => { startTimer(Number(b.dataset.cstart), `Étape ${cook.i} · ${b.dataset.clabel}`); b.textContent = "✅ Minuteur lancé"; b.disabled = true; };
    });
  }
  cook.el.querySelector(".cook-progress").textContent = cook.i === 0 ? `0 / ${total}` : `${cook.i} / ${total}`;
  cook.el.querySelector("[data-cprev]").disabled = cook.i === 0;
  cook.el.querySelector("[data-cnext]").textContent = cook.i === 0 ? "C'est parti →" : cook.i === total ? "✅ Terminé" : "Suivant →";
  renderTimers();
}

function closeCook(silent) {
  if (!cook.el) return;
  const running = cook.timers.some((t) => !t.done);
  if (!silent && running && !confirm("Des minuteurs sont en cours. Quitter le mode cuisine ?")) return;
  clearInterval(cook.tick);
  cook.timers = [];
  try { if (cook.wake) cook.wake.release(); } catch (e) { /* ignore */ }
  cook.wake = null;
  cook.el.remove();
  cook.el = null;
  document.body.classList.remove("cooking");
}

document.addEventListener("keydown", (e) => {
  if (!cook.el) return;
  if (e.key === "ArrowRight") cook.el.querySelector("[data-cnext]").click();
  if (e.key === "ArrowLeft") cook.el.querySelector("[data-cprev]").click();
  if (e.key === "Escape") closeCook();
});

if (typeof module !== "undefined") module.exports = { splitSteps, findDurations };
