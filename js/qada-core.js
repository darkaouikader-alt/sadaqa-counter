// Prières à rattraper : fonctions pures (testables avec Node), sans accès au DOM.

export const MAX_OWED = 200_000; // garde-fou contre une faute de frappe (≈ 110 ans de prières)
export const LOG_MAX = 300;      // mouvements gardés pour l'historique affiché

/** Unités proposées pour ajouter des prières manquées (nombre de jours). */
export const UNITS = {
  days: { label: 'jours', days: 1 },
  weeks: { label: 'semaines', days: 7 },
  months: { label: 'mois (30 jours)', days: 30 },
  years: { label: 'années (365 jours)', days: 365 },
};

export const freshQada = () => ({
  owed: [0, 0, 0, 0, 0],   // reste à rattraper : Fajr, Dhuhr, Asr, Maghrib, Icha
  done: [0, 0, 0, 0, 0],   // déjà rattrapées
  log: [],                 // [{ t, i, k: 'add' | 'done' | 'set', n }]
  stayDays: null,          // nombre de jours prévus sur place (planning)
});

const isInt = (n) => Number.isInteger(n);
const clampCount = (v) => (isInt(v) && v >= 0 ? Math.min(v, MAX_OWED) : 0);

/** Valide des données importées ou locales. */
export function cleanQada(q) {
  const d = freshQada();
  if (!q || typeof q !== 'object') return d;
  const five = (arr) => [0, 1, 2, 3, 4].map((i) => clampCount(Array.isArray(arr) ? arr[i] : 0));
  return {
    owed: five(q.owed),
    done: five(q.done),
    log: (Array.isArray(q.log) ? q.log : [])
      .filter((e) => e && Number.isFinite(e.t) && isInt(e.i) && e.i >= -1 && e.i < 5
        && ['add', 'done', 'set'].includes(e.k) && isInt(e.n))
      .map((e) => ({ t: Math.round(e.t), i: e.i, k: e.k, n: e.n }))
      .slice(-LOG_MAX),
    stayDays: isInt(q.stayDays) && q.stayDays > 0 && q.stayDays <= 3650 ? q.stayDays : null,
  };
}

const sum = (a) => a.reduce((x, y) => x + y, 0);
const pushLog = (q, entry) => { q.log.push(entry); if (q.log.length > LOG_MAX) q.log.splice(0, q.log.length - LOG_MAX); };

/** Ajoute n prières à rattraper pour la prière i (i = -1 : les 5). Modifie q. */
export function addOwed(q, i, n, t = Date.now()) {
  if (!isInt(n) || n <= 0) return 0;
  const idx = i === -1 ? [0, 1, 2, 3, 4] : [i];
  for (const k of idx) q.owed[k] = Math.min(q.owed[k] + n, MAX_OWED);
  pushLog(q, { t, i, k: 'add', n });
  return n * idx.length;
}

/** Marque une prière i comme rattrapée. Renvoie false s'il n'en reste aucune. */
export function markDone(q, i, t = Date.now()) {
  if (q.owed[i] <= 0) return false;
  q.owed[i] -= 1;
  q.done[i] += 1;
  pushLog(q, { t, i, k: 'done', n: 1 });
  return true;
}

/** Corrige à la main le nombre restant pour la prière i. */
export function setOwed(q, i, value, t = Date.now()) {
  const v = clampCount(value);
  if (v === q.owed[i]) return false;
  q.owed[i] = v;
  pushLog(q, { t, i, k: 'set', n: v });
  return true;
}

/** Résumé pour l'affichage. */
export function qadaSummary(q, now = new Date()) {
  const owed = sum(q.owed);
  const done = sum(q.done);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const today = q.log.filter((e) => e.k === 'done' && e.t >= start).reduce((a, e) => a + e.n, 0);
  return { owed, done, today, progress: owed + done ? done / (owed + done) : null };
}

/** Planning : combien en rattraper par jour pour finir en `days` jours. */
export function planPerDay(totalOwed, days) {
  if (!isInt(days) || days <= 0 || totalOwed <= 0) return null;
  return Math.ceil(totalOwed / days);
}

/** Combien de jours pour tout rattraper à `perDay` prières par jour. */
export function daysNeeded(totalOwed, perDay) {
  if (!isInt(perDay) || perDay <= 0) return null;
  return Math.ceil(totalOwed / perDay);
}
