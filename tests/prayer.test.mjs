// Tests des horaires et statistiques de prière. Lancer : npm test (fuseau Europe/Paris imposé).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  prayerTimesForDate, prayerStats, dayKey, addDays, countMask, buildIcs, parseHHMM,
} from '../js/prayer-times.js';

const hhmm = (d) => d.toTimeString().slice(0, 5);
const PARIS = [48.8566, 2.3522];

// Valeurs recoupées avec la bibliothèque de référence « adhan » (adhan-js 4.4.6),
// mêmes angles, école d'Asr standard. Écart toléré : 1 minute (arrondi).
const REF = [
  { date: '2026-12-18', method: 'uoif', t: ['07:22', '12:47', '14:38', '16:55', '18:13'] },
  { date: '2026-12-18', method: 'mwl', t: ['06:43', '12:47', '14:38', '16:55', '18:45'] },
  { date: '2026-06-21', method: 'uoif', t: ['04:13', '13:52', '18:10', '21:58', '23:32'] },
  { date: '2026-03-29', method: 'uoif', t: ['06:25', '13:55', '17:27', '20:17', '21:27'] }, // passage à l'heure d'été
];
const KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const minutes = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

for (const r of REF) {
  test(`Horaires Paris ${r.date} (${r.method})`, () => {
    const t = prayerTimesForDate(new Date(`${r.date}T12:00:00`), ...PARIS, { method: r.method });
    KEYS.forEach((k, i) => {
      const diff = Math.abs(minutes(hhmm(t[k])) - minutes(r.t[i]));
      assert.ok(diff <= 1, `${k} : ${hhmm(t[k])} attendu ${r.t[i]}`);
    });
  });
}

test('Icha après minuit en été (18°/17°) tombe le lendemain', () => {
  const t = prayerTimesForDate(new Date('2026-06-21T12:00:00'), ...PARIS, { method: 'mwl' });
  assert.equal(dayKey(t.isha), '2026-06-22');
  assert.ok(Math.abs(minutes(hhmm(t.isha)) - minutes('00:11')) <= 1);
});

test('Réglages mosquée : décalages, heure fixe, Asr hanafite', () => {
  const d = new Date('2026-12-18T12:00:00');
  const base = prayerTimesForDate(d, ...PARIS, { method: 'uoif' });
  const adj = prayerTimesForDate(d, ...PARIS, { method: 'uoif', offsets: [0, 5, 0, 3, 0], fixed: [null, null, null, null, '19:30'] });
  assert.equal(adj.dhuhr - base.dhuhr, 5 * 60000);
  assert.equal(adj.maghrib - base.maghrib, 3 * 60000);
  assert.equal(hhmm(adj.isha), '19:30');
  const hanafi = prayerTimesForDate(d, ...PARIS, { method: 'uoif', asr: 'hanafi' });
  assert.ok(hanafi.asr > base.asr, 'Asr hanafite plus tardif');
  assert.equal(parseHHMM('7:05'), 425);
  assert.equal(parseHHMM('25:00'), null);
});

test('Haute latitude (Oslo, juin) : horaires toujours définis et ordonnés', () => {
  const t = prayerTimesForDate(new Date('2026-06-21T12:00:00'), 59.91, 10.75, { method: 'mwl' });
  const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha];
  order.forEach((d) => assert.ok(!Number.isNaN(d.getTime())));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], `ordre ${i}`);
});

test('Statistiques : taux, séries, prière la plus manquée', () => {
  const now = new Date('2026-12-18T15:00:00'); // Fajr, Dhuhr et Asr sont passés
  const log = {};
  for (let i = 1; i <= 4; i++) log[dayKey(addDays(now, -i))] = 0b11111; // 4 jours complets
  log[dayKey(addDays(now, -5))] = 0b01111; // Icha manquée
  log[dayKey(now)] = 0b00011; // Fajr + Dhuhr cochées, Asr pas encore
  const s = prayerStats(log, now, 3);
  assert.equal(s.today, 2);
  assert.equal(s.streak, 4); // aujourd'hui incomplet → série jusqu'à hier
  assert.equal(s.bestStreak, 4);
  // 7 jours = 5 jours passés depuis le début du suivi + aujourd'hui (3 prières dues)
  assert.equal(s.week.due, 5 * 5 + 3);
  assert.equal(s.week.done, 4 * 5 + 4 + 2);
  assert.equal(s.week.perPrayer[4], 4 / 5); // Icha : 4 sur 5 (aujourd'hui pas encore due)
  assert.equal(countMask(0b10101), 3);
});

test('Export calendrier .ics', () => {
  const ics = buildIcs({ start: new Date('2026-12-18T00:00:00'), days: 2, lat: PARIS[0], lon: PARIS[1], settings: { method: 'uoif' }, alarmMinutes: 10, place: 'Paris' });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 10);
  assert.match(ics, /UID:2026-12-18-fajr@sadaqa-counter/);
  assert.match(ics, /DTSTART:20261218T062200Z/); // Fajr 07:22 heure de Paris = 06:22 UTC
  assert.match(ics, /TRIGGER:-PT10M/);
  assert.ok(ics.includes('\r\n'));
});
