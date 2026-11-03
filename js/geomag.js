// Implémentation locale et légère du World Magnetic Model (WMM).
// Algorithme classique « geomag » (NOAA) : harmoniques sphériques jusqu'au degré 12,
// conversion géodésique → sphérique sur l'ellipsoïde WGS-84.
// Sert uniquement à calculer la déclinaison magnétique (nord magnétique → nord vrai).

import { WMM2025 } from './wmm2025.js';

const A = 6378.137;          // demi-grand axe WGS-84 (km)
const B = 6356.7523142;      // demi-petit axe WGS-84 (km)
const RE = 6371.2;           // rayon de référence géomagnétique (km)
const A2 = A * A, B2 = B * B, C2 = A2 - B2, A4 = A2 * A2, B4 = B2 * B2, C4 = A4 - B4;
const DTR = Math.PI / 180;

const matrix = (n) => Array.from({ length: n }, () => new Float64Array(n));

function prepare(model) {
  const N = model.nMax;
  const S = N + 1;
  const c = matrix(S), cd = matrix(S), k = matrix(S), snorm = matrix(S);
  // c[m][n] = g(n,m) ; c[n][m-1] = h(n,m) (stockage compact classique)
  for (let n = 1; n <= N; n++) {
    for (let m = 0; m <= n; m++) {
      const i = (n * (n + 1)) / 2 + m;
      c[m][n] = model.g[i];
      cd[m][n] = model.gDot[i];
      if (m > 0) {
        c[n][m - 1] = model.h[i];
        cd[n][m - 1] = model.hDot[i];
      }
    }
  }
  // Coefficients de Schmidt semi-normalisés → non normalisés
  snorm[0][0] = 1;
  for (let n = 1; n <= N; n++) {
    snorm[0][n] = (snorm[0][n - 1] * (2 * n - 1)) / n;
    let j = 2;
    for (let m = 0; m <= n; m++) {
      k[m][n] = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
      if (m > 0) {
        const flnmj = ((n - m + 1) * j) / (n + m);
        snorm[m][n] = snorm[m - 1][n] * Math.sqrt(flnmj);
        j = 1;
        c[n][m - 1] *= snorm[m][n];
        cd[n][m - 1] *= snorm[m][n];
      }
      c[m][n] *= snorm[m][n];
      cd[m][n] *= snorm[m][n];
    }
  }
  k[1][1] = 0;
  return { N, S, c, cd, k, epoch: model.epoch };
}

const PREPARED = prepare(WMM2025);

/** Année décimale (ex. 2026.84) pour une Date. */
export function decimalYear(date = new Date()) {
  const y = date.getUTCFullYear();
  const start = Date.UTC(y, 0, 1);
  const end = Date.UTC(y + 1, 0, 1);
  return y + (date.getTime() - start) / (end - start);
}

/**
 * Champ magnétique au point donné.
 * @param {number} lat  latitude géodésique (°)
 * @param {number} lon  longitude (°, est positif)
 * @param {number} altKm altitude au-dessus de l'ellipsoïde (km)
 * @param {number} year année décimale
 * @returns {{x:number,y:number,z:number,declination:number}} composantes en nT, déclinaison en °
 */
export function magneticField(lat, lon, altKm, year) {
  const { N, S, c, cd, k, epoch } = PREPARED;
  const dt = year - epoch;
  const rlat = lat * DTR, rlon = lon * DTR;
  const srlat = Math.sin(rlat), crlat = Math.cos(rlat);
  const srlat2 = srlat * srlat, crlat2 = crlat * crlat;

  const sp = new Float64Array(S), cp = new Float64Array(S);
  sp[0] = 0; cp[0] = 1;
  sp[1] = Math.sin(rlon); cp[1] = Math.cos(rlon);
  for (let m = 2; m <= N; m++) {
    sp[m] = sp[1] * cp[m - 1] + cp[1] * sp[m - 1];
    cp[m] = cp[1] * cp[m - 1] - sp[1] * sp[m - 1];
  }

  // Géodésique → sphérique
  const q = Math.sqrt(A2 - C2 * srlat2);
  const q1 = altKm * q;
  const q2 = ((q1 + A2) / (q1 + B2)) ** 2;
  const ct = srlat / Math.sqrt(q2 * crlat2 + srlat2);
  const st = Math.sqrt(1 - ct * ct);
  const r2 = altKm * altKm + 2 * q1 + (A4 - C4 * srlat2) / (q * q);
  const r = Math.sqrt(r2);
  const d = Math.sqrt(A2 * crlat2 + B2 * srlat2);
  const ca = (altKm + d) / r;
  const sa = (C2 * crlat * srlat) / (r * d);

  const p = matrix(S), dp = matrix(S);
  const pp = new Float64Array(S);
  p[0][0] = 1; pp[0] = 1;

  const aor = RE / r;
  let ar = aor * aor;
  let br = 0, bt = 0, bp = 0, bpp = 0;

  for (let n = 1; n <= N; n++) {
    ar *= aor;
    for (let m = 0; m <= n; m++) {
      // Polynômes de Legendre associés (non normalisés) et dérivées
      if (n === m) {
        p[m][n] = st * p[m - 1][n - 1];
        dp[m][n] = st * dp[m - 1][n - 1] + ct * p[m - 1][n - 1];
      } else if (n === 1 && m === 0) {
        p[m][n] = ct * p[m][n - 1];
        dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1];
      } else {
        const pm2 = m > n - 2 ? 0 : p[m][n - 2];
        const dpm2 = m > n - 2 ? 0 : dp[m][n - 2];
        p[m][n] = ct * p[m][n - 1] - k[m][n] * pm2;
        dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1] - k[m][n] * dpm2;
      }
      // Variation séculaire
      const g = c[m][n] + dt * cd[m][n];
      const h = m !== 0 ? c[n][m - 1] + dt * cd[n][m - 1] : 0;
      const par = ar * p[m][n];
      const temp1 = g * cp[m] + h * sp[m];
      const temp2 = g * sp[m] - h * cp[m];
      bt -= ar * temp1 * dp[m][n];
      bp += m * temp2 * par;
      br += (n + 1) * temp1 * par;
      // Cas particulier : pôles géographiques
      if (st === 0 && m === 1) {
        pp[n] = n === 1 ? pp[n - 1] : ct * pp[n - 1] - k[m][n] * pp[n - 2];
        bpp += m * temp2 * ar * pp[n];
      }
    }
  }
  bp = st === 0 ? bpp : bp / st;

  // Sphérique → géodésique
  const x = -bt * ca - br * sa;
  const y = bp;
  const z = bt * sa - br * ca;
  return { x, y, z, declination: Math.atan2(y, x) / DTR };
}

/**
 * Déclinaison magnétique (°, positive vers l'est).
 * Nord vrai = cap magnétique + déclinaison.
 */
export function magneticDeclination(lat, lon, date = new Date(), altKm = 0) {
  const year = decimalYear(date);
  const inRange = year >= WMM2025.validFrom && year < WMM2025.validTo;
  return {
    declination: magneticField(lat, lon, altKm, year).declination,
    year,
    inRange,
    model: WMM2025.name,
    // Incertitude globale typique de la déclinaison WMM (~0,3–0,5° aux latitudes moyennes),
    // dégradée hors de la période de validité du modèle.
    uncertainty: inRange ? 0.5 : 2,
  };
}
