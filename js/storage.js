// Stockage local : tout reste sur le téléphone (localStorage), rien n'est envoyé.
// Les montants sont stockés en centimes (entiers) pour éviter les erreurs d'arrondi.

const KEY = 'sadaqa-counter:v1';
const SCHEMA = 1;
const APP_ID = 'sadaqa-counter';

const fresh = () => ({
  schema: SCHEMA,
  settings: { rateCents: 100 },
  taps: [],        // [{ t: horodatage ms, c: centimes }]
  donations: [],   // [{ t: horodatage ms, c: centimes }]
  location: null,  // { lat, lon, label, source, t }
  lastBackup: null,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

const isInt = (n) => Number.isInteger(n);
const cleanEntries = (arr, { allowZero = false } = {}) =>
  (Array.isArray(arr) ? arr : [])
    .filter((e) => e && Number.isFinite(e.t) && isInt(e.c) && (allowZero ? e.c >= 0 : e.c > 0) && e.c < 1e9)
    .map((e) => ({ t: Math.round(e.t), c: e.c }))
    .sort((a, b) => a.t - b.t);

/** Valide et nettoie un état (local ou importé). Lève une erreur si inexploitable. */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Fichier illisible.');
  const data = raw.app === APP_ID && raw.data ? raw.data : raw; // accepte l'export ou l'état brut
  if (!Array.isArray(data.taps) || !Array.isArray(data.donations)) {
    throw new Error("Ce fichier n'est pas une sauvegarde Sadaqa Counter.");
  }
  const s = fresh();
  const rate = data.settings?.rateCents;
  s.settings.rateCents = isInt(rate) && rate > 0 && rate <= 1_000_000 ? rate : 100;
  s.taps = cleanEntries(data.taps, { allowZero: true });
  s.donations = cleanEntries(data.donations);
  const loc = data.location;
  if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lon) && Math.abs(loc.lat) <= 90 && Math.abs(loc.lon) <= 180) {
    s.location = { lat: loc.lat, lon: loc.lon, label: String(loc.label ?? '').slice(0, 80), source: String(loc.source ?? 'manual'), t: loc.t ?? Date.now() };
  }
  s.lastBackup = Number.isFinite(data.lastBackup) ? data.lastBackup : null;
  s.createdAt = Number.isFinite(data.createdAt) ? data.createdAt : Date.now();
  s.updatedAt = Number.isFinite(data.updatedAt) ? data.updatedAt : Date.now();
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) {
    console.warn('Données locales illisibles, démarrage à vide.', err);
  }
  return fresh();
}

let state = load();
const listeners = new Set();
let saveError = null;

function commit() {
  state.updatedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveError = null;
  } catch (err) {
    saveError = err;
    console.error('Échec de la sauvegarde locale', err);
  }
  listeners.forEach((fn) => fn(state));
}

export const store = {
  get state() { return state; },
  get saveError() { return saveError; },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** Modifie l'état puis enregistre. */
  update(mutator) { mutator(state); commit(); },

  /** Sérialise une sauvegarde complète. */
  exportJSON() {
    return JSON.stringify({ app: APP_ID, schema: SCHEMA, exportedAt: new Date().toISOString(), data: state }, null, 2);
  },

  /** Analyse un fichier de sauvegarde sans l'appliquer (pour confirmation). */
  parseBackup(text) {
    let json;
    try { json = JSON.parse(text); } catch { throw new Error("Le fichier n'est pas un JSON valide."); }
    return normalize(json);
  },

  replace(newState) { state = newState; commit(); },

  reset() {
    const keep = { location: state.location, rateCents: state.settings.rateCents };
    state = fresh();
    state.location = keep.location;
    state.settings.rateCents = keep.rateCents;
    commit();
  },

  /** Demande au navigateur de ne pas effacer les données (stockage persistant). */
  async requestPersist() {
    if (!navigator.storage?.persist) return null;
    try {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch { return null; }
  },
};

// Synchronise si l'app est ouverte dans deux onglets (utile sur ordinateur).
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { state = normalize(JSON.parse(e.newValue)); listeners.forEach((fn) => fn(state)); } catch { /* ignore */ }
});
