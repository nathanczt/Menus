// Synchronisation entre appareils et partage avec le foyer, via un Gist GitHub privé.
// - chaque appareil garde ses données en local (fonctionne hors ligne)
// - quand c'est activé, les semaines, cases cochées et favoris sont fusionnés avec le Gist
// - fusion fine : chaque case cochée / note a son horodatage, la plus récente gagne

const SYNC_KEY = "menus-sync-v1";
const SYNC_FILE = "menus-sync.json";
const SYNC_DESC = "Menus – synchronisation (ne pas supprimer)";
const GH = "https://api.github.com";

function syncConf() {
  try { return JSON.parse(localStorage.getItem(SYNC_KEY) || "null"); } catch (e) { return null; }
}
function setSyncConf(c) {
  try { if (c) localStorage.setItem(SYNC_KEY, JSON.stringify(c)); else localStorage.removeItem(SYNC_KEY); } catch (e) { /* ignore */ }
}

// ---------- Fusion (pure, testable) ----------
function mergeWeek(a, b) {
  // base = la version modifiée le plus récemment (nom, menus, liste…)
  const [base, other] = (a.updated || a.date || 0) >= (b.updated || b.date || 0) ? [a, b] : [b, a];
  const out = JSON.parse(JSON.stringify(base));
  // cases cochées : la plus récente gagne, case par case
  const ta = a.checkTs || {}, tb = b.checkTs || {};
  out.checkTs = {};
  out.checked = {};
  new Set([...Object.keys(ta), ...Object.keys(tb), ...Object.keys(a.checked || {}), ...Object.keys(b.checked || {})]).forEach((k) => {
    const sa = ta[k] || 0, sb = tb[k] || 0;
    const winner = sa >= sb ? a : b;
    out.checkTs[k] = Math.max(sa, sb);
    if (winner.checked && winner.checked[k]) out.checked[k] = true;
  });
  // articles ajoutés à la main : union, sauf ceux supprimés plus récemment
  const removed = { ...(other.extraRemoved || {}), ...(base.extraRemoved || {}) };
  const extraTs = { ...(other.extraTs || {}), ...(base.extraTs || {}) };
  out.extra = [...new Set([...(a.extra || []), ...(b.extra || [])])].filter((x) => !(removed[x] && removed[x] > (extraTs[x] || 0)));
  out.extraRemoved = removed;
  out.extraTs = extraTs;
  return out;
}

function mergeDocs(local, remote) {
  if (!remote) return local;
  const deleted = { ...(remote.deleted || {}), ...(local.deleted || {}) };
  Object.keys(remote.deleted || {}).forEach((id) => { deleted[id] = Math.max(deleted[id] || 0, remote.deleted[id]); });
  const byId = {};
  [...(remote.weeks || []), ...(local.weeks || [])].forEach((w) => { byId[w.id] = byId[w.id] ? mergeWeek(byId[w.id], w) : w; });
  const weeks = Object.values(byId)
    .filter((w) => !(deleted[w.id] && deleted[w.id] >= (w.updated || w.date || 0)))
    .sort((x, y) => (y.date || 0) - (x.date || 0));

  const ratings = {}, ratingTs = {};
  new Set([...Object.keys(local.ratingTs || {}), ...Object.keys(remote.ratingTs || {}), ...Object.keys(local.ratings || {}), ...Object.keys(remote.ratings || {})]).forEach((id) => {
    const tl = (local.ratingTs || {})[id] || 0, tr = (remote.ratingTs || {})[id] || 0;
    const src = tl >= tr ? local : remote;
    ratingTs[id] = Math.max(tl, tr);
    if (src.ratings && src.ratings[id]) ratings[id] = src.ratings[id];
  });
  const favMeals = {};
  Object.keys(ratings).forEach((id) => {
    if (ratings[id] === 1) favMeals[id] = (local.favMeals || {})[id] || (remote.favMeals || {})[id];
    if (!favMeals[id]) delete favMeals[id];
  });
  return { v: 1, weeks, deleted, ratings, ratingTs, favMeals };
}

// ---------- GitHub Gist ----------
async function gh(path, opts = {}, token) {
  const res = await fetch(GH + path, {
    ...opts,
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, ...(opts.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (res.status === 401 || res.status === 403) throw new Error("Clé refusée par GitHub (vérifie qu'elle a la permission Gists en lecture/écriture).");
  if (!res.ok) throw new Error("GitHub a répondu " + res.status);
  return res.json();
}

async function readGist(conf) {
  const g = await gh("/gists/" + conf.gistId, {}, conf.token);
  const f = g.files && g.files[SYNC_FILE];
  if (!f) return null;
  let content = f.content;
  if (f.truncated && f.raw_url) content = await (await fetch(f.raw_url)).text();
  try { return JSON.parse(content); } catch (e) { return null; }
}

async function writeGist(conf, doc) {
  await gh("/gists/" + conf.gistId, { method: "PATCH", body: JSON.stringify({ files: { [SYNC_FILE]: { content: JSON.stringify(doc) } } }) }, conf.token);
}

// Trouve le Gist de l'appli sur le compte (ou le crée)
async function connectSync(token, gistId) {
  token = token.trim();
  if (!gistId) {
    const list = await gh("/gists?per_page=100", {}, token);
    const found = list.find((g) => g.description === SYNC_DESC && g.files && g.files[SYNC_FILE]);
    if (found) gistId = found.id;
    else {
      const created = await gh("/gists", {
        method: "POST",
        body: JSON.stringify({ description: SYNC_DESC, public: false, files: { [SYNC_FILE]: { content: JSON.stringify({ v: 1, weeks: [] }) } } }),
      }, token);
      gistId = created.id;
    }
  }
  const conf = { token, gistId, last: 0, status: "ok" };
  setSyncConf(conf);
  return conf;
}

// ---------- Boucle de synchro ----------
let syncTimer = null, syncBusy = false, syncPending = false;

function scheduleSync(delay = 1500) {
  if (!syncConf()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(runSync, delay);
}

async function runSync() {
  const conf = syncConf();
  if (!conf || !navigator.onLine) return;
  if (syncBusy) { syncPending = true; return; }
  syncBusy = true;
  try {
    const remote = await readGist(conf);
    const local = getLocalDoc();
    const merged = mergeDocs(local, remote);
    const changedLocal = JSON.stringify(normalizeDoc(local)) !== JSON.stringify(merged);
    applyDoc(merged);
    if (!remote || JSON.stringify(normalizeDoc(remote)) !== JSON.stringify(merged)) await writeGist(conf, merged);
    setSyncConf({ ...conf, last: Date.now(), status: "ok", error: null });
    if (changedLocal) onSyncApplied();
  } catch (e) {
    setSyncConf({ ...conf, status: "error", error: e.message });
  } finally {
    syncBusy = false;
    updateSyncBadge();
    if (syncPending) { syncPending = false; scheduleSync(300); }
  }
}

function normalizeDoc(d) {
  return mergeDocs({ v: 1, weeks: d.weeks || [], deleted: d.deleted || {}, ratings: d.ratings || {}, ratingTs: d.ratingTs || {}, favMeals: d.favMeals || {} }, { v: 1, weeks: [] });
}

// Lien d'invitation : #sync=<base64(token|gistId)>
function inviteLink(conf) {
  const payload = btoa(unescape(encodeURIComponent(conf.token + "|" + conf.gistId)));
  return location.origin + location.pathname + "#sync=" + payload;
}

function readInviteFromHash() {
  const m = location.hash.match(/sync=([A-Za-z0-9+/=_-]+)/);
  if (!m) return null;
  try {
    const [token, gistId] = decodeURIComponent(escape(atob(m[1]))).split("|");
    history.replaceState(null, "", location.pathname + location.search);
    return token && gistId ? { token, gistId } : null;
  } catch (e) { return null; }
}

if (typeof module !== "undefined") module.exports = { mergeDocs, mergeWeek };
