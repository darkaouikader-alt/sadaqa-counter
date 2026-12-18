// Calcul local des horaires de prière (fonctions pures, testables avec Node).
// Algorithme astronomique classique (position du soleil, PrayTimes.org v2) :
// Fajr et Icha selon l'angle du soleil sous l'horizon, Asr selon la longueur de l'ombre.
// Aucune donnée n'est téléchargée : tout est calculé sur le téléphone.

export const PRAYERS = [
  { key: 'fajr', name: 'Fajr', ar: 'الفجر' },
  { key: 'dhuhr', name: 'Dhuhr', ar: 'الظهر' },
  { key: 'asr', name: 'Asr', ar: 'العصر' },
  { key: 'maghrib', name: 'Maghrib', ar: 'المغرب' },
  { key: 'isha', name: 'Icha', ar: 'العشاء' },
];

/** Méthodes de calcul courantes (angles du soleil sous l'horizon, en degrés). */
export const METHODS = {
  uoif: { label: 'UOIF — France (12° / 12°)', fajr: 12, isha: 12 },
  france15: { label: 'France (15° / 15°)', fajr: 15, isha: 15 },
  france18: { label: 'France (18° / 18°)', fajr: 18, isha: 18 },
  mwl: { label: 'Ligue islamique mondiale (18° / 17°)', fajr: 18, isha: 17 },
  isna: { label: 'ISNA — Amérique du Nord (15° / 15°)', fajr: 15, isha: 15 },
  egypt: { label: 'Égypte (19,5° / 17,5°)', fajr: 19.5, isha: 17.5 },
  makkah: { label: 'Umm al-Qura — La Mecque (18,5° / +90 min)', fajr: 18.5, ishaMinutes: 90 },
  morocco: { label: 'Maroc (19° / 17°)', fajr: 19, isha: 17 },
  algeria: { label: 'Algérie (18° / 17°)', fajr: 18, isha: 17 },
};

const DTR = Math.PI / 180;
const dsin = (d) => Math.sin(d * DTR);
const dcos = (d) => Math.cos(d * DTR);
const dtan = (d) => Math.tan(d * DTR);
const darcsin = (x) => Math.asin(x) / DTR;
const darccos = (x) => Math.acos(x) / DTR;
const darctan2 = (y, x) => Math.atan2(y, x) / DTR;
const darccot = (x) => Math.atan(1 / x) / DTR;
const fixAngle = (a) => a - 360 * Math.floor(a / 360);
const fixHour = (a) => a - 24 * Math.floor(a / 24);
const timeDiff = (a, b) => fixHour(b - a);

function julian(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

/** Déclinaison du soleil et équation du temps pour un jour julien. */
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  return { decl: darcsin(dsin(e) * dsin(L)), eqt: q / 15 - fixHour(RA) };
}

/**
 * Horaires « bruts » en heures décimales locales (ex. 7.25 = 07:15) pour une date civile.
 * @param {{year:number, month:number, day:number}} ymd  mois de 1 à 12
 * @param {number} lat
 * @param {number} lon
 * @param {number} tz   décalage horaire du jour en heures (ex. 1 pour Paris en hiver)
 * @param {{fajr:number, isha?:number, ishaMinutes?:number, asrFactor?:number}} params
 */
export function computeHours({ year, month, day }, lat, lon, tz, params) {
  const jDate = julian(year, month, day) - lon / (15 * 24);
  const asrFactor = params.asrFactor ?? 1;
  const RISE_SET = 0.833; // réfraction + rayon apparent du soleil

  const midDay = (t) => fixHour(12 - sunPosition(jDate + t).eqt);
  const sunAngleTime = (angle, t, ccw) => {
    const { decl } = sunPosition(jDate + t);
    const T = darccos((-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat))) / 15;
    return midDay(t) + (ccw ? -T : T);
  };
  const asrTime = (t) => {
    const { decl } = sunPosition(jDate + t);
    return sunAngleTime(-darccot(asrFactor + dtan(Math.abs(lat - decl))), t);
  };

  // Valeurs de départ, puis deux itérations pour affiner
  let h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = (x) => x / 24;
    h = {
      fajr: sunAngleTime(params.fajr, p(h.fajr), true),
      sunrise: sunAngleTime(RISE_SET, p(h.sunrise), true),
      dhuhr: midDay(p(h.dhuhr)),
      asr: asrTime(p(h.asr)),
      sunset: sunAngleTime(RISE_SET, p(h.sunset)),
      isha: params.ishaMinutes ? h.sunset : sunAngleTime(params.isha, p(h.isha)),
    };
  }

  // Passage en heure locale
  for (const k of Object.keys(h)) h[k] += tz - lon / 15;
  if (params.ishaMinutes) h.isha = h.sunset + params.ishaMinutes / 60;

  // Hautes latitudes (règle « basée sur l'angle ») : quand le soleil ne descend
  // pas assez bas (étés nordiques), Fajr et Icha sont bornés à une fraction de la nuit.
  const night = timeDiff(h.sunset, h.sunrise);
  const fajrPortion = (params.fajr / 60) * night;
  if (Number.isNaN(h.fajr) || timeDiff(h.fajr, h.sunrise) > fajrPortion) h.fajr = h.sunrise - fajrPortion;
  if (!params.ishaMinutes) {
    const ishaPortion = (params.isha / 60) * night;
    if (Number.isNaN(h.isha) || timeDiff(h.sunset, h.isha) > ishaPortion) h.isha = h.sunset + ishaPortion;
  }

  return { fajr: h.fajr, sunrise: h.sunrise, dhuhr: h.dhuhr, asr: h.asr, maghrib: h.sunset, isha: h.isha };
}

/** Décalage horaire local (heures) de l'appareil pour une date donnée (gère l'heure d'été). */
export function localTzHours(year, month, day) {
  return -new Date(year, month - 1, day, 12).getTimezoneOffset() / 60;
}

/** "HH:MM" valide → minutes depuis minuit, sinon null. */
export function parseHHMM(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Paramètres complets à partir des réglages enregistrés. */
export function paramsFromSettings(settings = {}) {
  const method = METHODS[settings.method] || METHODS.uoif;
  return { ...method, asrFactor: settings.asr === 'hanafi' ? 2 : 1 };
}

/**
 * Horaires d'une journée, sous forme de Date, avec les réglages de mosquée appliqués
 * (décalage en minutes par prière, ou heure fixe « HH:MM »).
 * @param {Date} date  n'importe quel instant du jour voulu (heure locale de l'appareil)
 */
export function prayerTimesForDate(date, lat, lon, settings = {}) {
  const year = date.getFullYear(), month = date.getMonth() + 1, day = date.getDate();
  const tz = localTzHours(year, month, day);
  const hours = computeHours({ year, month, day }, lat, lon, tz, paramsFromSettings(settings));
  const midnight = new Date(year, month - 1, day);
  const toDate = (minutes) => {
    const d = new Date(midnight);
    d.setMinutes(minutes); // setMinutes gère le dépassement de minuit
    return d;
  };
  const out = { sunrise: toDate(Math.round(hours.sunrise * 60)) };
  PRAYERS.forEach((p, i) => {
    const fixed = parseHHMM(settings.fixed?.[i]);
    const offset = Number(settings.offsets?.[i]) || 0;
    out[p.key] = toDate(fixed ?? Math.round(hours[p.key] * 60) + offset);
  });
  return out;
}

/** Clé de jour locale « AAAA-MM-JJ ». */
export function dayKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** « AAAA-MM-JJ » → Date à minuit local. */
export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const addDays = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };

/** Nombre de prières cochées dans un masque (5 bits). */
export const countMask = (mask) => [0, 1, 2, 3, 4].reduce((n, i) => n + ((mask >> i) & 1), 0);

/**
 * Statistiques à partir des cases cochées { 'AAAA-MM-JJ': masque }.
 * Les jours avant la première prière cochée ne comptent pas (pas de faux « 0 % » au début).
 * Aujourd'hui, seules les prières déjà passées (ou cochées) entrent dans le calcul.
 * @param {Record<string, number>} log
 * @param {Date} now
 * @param {number} duesToday  nombre de prières dont l'heure est passée aujourd'hui
 */
export function prayerStats(log, now, duesToday = 5) {
  const todayKey = dayKey(now);
  const keys = Object.keys(log).filter((k) => log[k] > 0).sort();
  const firstKey = keys[0] && keys[0] < todayKey ? keys[0] : todayKey;
  const todayMask = log[todayKey] || 0;

  const windowStats = (days) => {
    let done = 0, due = 0;
    const per = [0, 0, 0, 0, 0], perDue = [0, 0, 0, 0, 0];
    for (let i = 0; i < days; i++) {
      const k = dayKey(addDays(now, -i));
      if (k < firstKey) break;
      const mask = log[k] || 0;
      for (let p = 0; p < 5; p++) {
        const isDone = (mask >> p) & 1;
        const isDue = k !== todayKey || p < duesToday || isDone;
        if (!isDue) continue;
        perDue[p]++; due++;
        if (isDone) { per[p]++; done++; }
      }
    }
    return { done, due, rate: due ? done / due : null, perPrayer: per.map((n, p) => (perDue[p] ? n / perDue[p] : null)) };
  };

  // Série de jours complets (aujourd'hui compte s'il est déjà complet)
  let streak = 0;
  let cursor = countMask(todayMask) === 5 ? now : addDays(now, -1);
  while (countMask(log[dayKey(cursor)] || 0) === 5) { streak++; cursor = addDays(cursor, -1); }

  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    if (countMask(log[k]) !== 5) { run = 0; prev = k; continue; }
    run = prev && dayKey(addDays(keyToDate(prev), 1)) === k && run > 0 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }

  return {
    today: countMask(todayMask),
    week: windowStats(7),
    month: windowStats(30),
    streak,
    bestStreak: Math.max(best, streak),
  };
}

/* ---------- Export calendrier (.ics) pour les rappels iOS ---------- */
const icsDate = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsEscape = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

/**
 * Fichier iCalendar : un événement par prière, avec une alarme.
 * @param {{start: Date, days: number, lat: number, lon: number, settings: object, alarmMinutes: number, place?: string}} o
 */
export function buildIcs({ start, days, lat, lon, settings, alarmMinutes = 0, place = '' }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sadaqa Counter//Prieres//FR',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Prières',
  ];
  const stamp = icsDate(new Date());
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i);
    const t = prayerTimesForDate(day, lat, lon, settings);
    for (const p of PRAYERS) {
      const begin = t[p.key];
      const end = new Date(begin.getTime() + 15 * 60000);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${dayKey(day)}-${p.key}@sadaqa-counter`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${icsDate(begin)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${icsEscape(`🕌 ${p.name} · ${p.ar}`)}`,
        ...(place ? [`LOCATION:${icsEscape(place)}`] : []),
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(`C'est l'heure de ${p.name}`)}`,
        `TRIGGER:-PT${Math.max(0, Math.round(alarmMinutes))}M`, 'END:VALARM',
        'END:VEVENT',
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
