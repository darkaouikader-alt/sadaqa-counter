// Fonctions pures pour la Qibla (aucune dépendance au DOM : testables avec Node).

/** Coordonnées de la Kaaba (Masjid al-Haram, La Mecque). */
export const KAABA = Object.freeze({ lat: 21.4225, lon: 39.8262 });

const EARTH_RADIUS_KM = 6371.0088; // rayon moyen (IUGG)
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

/** Ramène un angle dans [0, 360). */
export function normalize360(deg) {
  return ((deg % 360) + 360) % 360;
}

/** Écart signé le plus court de `from` vers `to`, dans [-180, 180). Positif = tourner à droite. */
export function angleDiff(to, from) {
  return normalize360(to - from + 180) - 180;
}

/**
 * Direction initiale de l'orthodromie (grand cercle) vers la Kaaba.
 * @returns {number} angle en degrés depuis le nord vrai, sens horaire, dans [0, 360) — NaN à la Kaaba.
 */
export function qiblaBearing(lat, lon) {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA.lat);
  const dLon = toRad(KAABA.lon - lon);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) return NaN;
  return normalize360(toDeg(Math.atan2(y, x)));
}

/** Distance orthodromique (formule de haversine), en km. */
export function distanceKm(lat1, lon1, lat2 = KAABA.lat, lon2 = KAABA.lon) {
  const dPhi = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const DIRECTIONS = [
  'nord', 'nord-nord-est', 'nord-est', 'est-nord-est',
  'est', 'est-sud-est', 'sud-est', 'sud-sud-est',
  'sud', 'sud-sud-ouest', 'sud-ouest', 'ouest-sud-ouest',
  'ouest', 'ouest-nord-ouest', 'nord-ouest', 'nord-nord-ouest',
];

/** Direction en toutes lettres sur une rose à 16 aires (ex. 119° → « est-sud-est »). */
export function directionText(deg) {
  if (!Number.isFinite(deg)) return '—';
  return DIRECTIONS[Math.round(normalize360(deg) / 22.5) % 16];
}

/** Lit un nombre décimal saisi en français ou en anglais (« 48,85 » ou « 48.85 »). */
export function parseDecimal(text) {
  if (typeof text === 'number') return text;
  const s = String(text ?? '').trim().replace(/\s/g, '').replace(',', '.').replace(/^−/, '-');
  if (!/^[-+]?\d+(\.\d+)?$/.test(s) && !/^[-+]?\.\d+$/.test(s)) return NaN;
  return Number(s);
}

/** Coordonnées valides ? */
export function isValidCoords(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}
