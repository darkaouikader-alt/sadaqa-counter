// Lancer : npm test   (Node 20+, aucune dépendance)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  qiblaBearing, distanceKm, directionText, angleDiff, normalize360, parseDecimal, isValidCoords, KAABA,
} from '../js/qibla-math.js';
import { magneticDeclination } from '../js/geomag.js';

// Valeurs de référence : direction orthodromique (grand cercle) vers la Kaaba
// (21.4225 N, 39.8262 E), telles que publiées par les calculateurs de Qibla usuels
// (ex. qiblafinder.withgoogle.com, islamicfinder.org), arrondies au dixième de degré.
const CITIES = [
  { name: 'Paris',    lat: 48.8566, lon: 2.3522,   bearing: 119.2, km: 4496,  dir: 'est-sud-est' },
  { name: 'Londres',  lat: 51.5074, lon: -0.1278,  bearing: 119.0, km: 4794,  dir: 'est-sud-est' },
  { name: 'New York', lat: 40.7128, lon: -74.0060, bearing: 58.5,  km: 10306, dir: 'est-nord-est' },
  { name: 'Jakarta',  lat: -6.2088, lon: 106.8456, bearing: 295.1, km: 7920,  dir: 'ouest-nord-ouest' },
];

for (const c of CITIES) {
  test(`Qibla depuis ${c.name}`, () => {
    const b = qiblaBearing(c.lat, c.lon);
    assert.ok(Math.abs(b - c.bearing) < 0.2, `${c.name}: ${b.toFixed(2)}° attendu ≈ ${c.bearing}°`);
    const d = distanceKm(c.lat, c.lon);
    assert.ok(Math.abs(d - c.km) / c.km < 0.01, `${c.name}: ${d.toFixed(0)} km attendu ≈ ${c.km} km`);
    assert.equal(directionText(b), c.dir);
  });
}

test('Cas limites de la Qibla', () => {
  assert.ok(Number.isNaN(qiblaBearing(KAABA.lat, KAABA.lon)), 'indéfinie à la Kaaba');
  assert.ok(distanceKm(KAABA.lat, KAABA.lon) < 1e-9);
  // Médine est au nord / nord-nord-ouest de La Mecque → Qibla vers le sud.
  const medine = qiblaBearing(24.5247, 39.5692);
  assert.ok(medine > 170 && medine < 190, `Médine: ${medine}`);
  // À l'antipode exact, toutes les directions mènent à La Mecque : indéfinie.
  assert.ok(Number.isNaN(qiblaBearing(-21.4225, -140.1738)));
  // Juste à côté, la direction redevient un nombre valide.
  assert.ok(Number.isFinite(qiblaBearing(-21.0, -140.1738)));
});

test('Angles et textes', () => {
  assert.equal(normalize360(-10), 350);
  assert.equal(normalize360(720), 0);
  assert.equal(angleDiff(10, 350), 20);
  assert.equal(angleDiff(350, 10), -20);
  assert.equal(directionText(0), 'nord');
  assert.equal(directionText(135), 'sud-est');
  assert.equal(directionText(359), 'nord');
});

test('Saisie de nombres et coordonnées', () => {
  assert.equal(parseDecimal('48,8566'), 48.8566);
  assert.equal(parseDecimal(' -74.006 '), -74.006);
  assert.ok(Number.isNaN(parseDecimal('abc')));
  assert.ok(isValidCoords(48.8, 2.3));
  assert.ok(!isValidCoords(91, 0));
  assert.ok(!isValidCoords(0, 181));
});

// Valeurs WMM2025 de référence (déclinaison en degrés, altitude 0, 1er janvier 2025),
// recoupées avec une implémentation indépendante du modèle (paquet npm « geomagnetism »).
const WMM_REF = [
  { lat: 48.8566, lon: 2.3522,  decl: 1.818 },
  { lat: 40.7128, lon: -74.006, decl: -12.534 },
  { lat: 80,      lon: 0,       decl: 1.281 },
  { lat: -80,     lon: 240,     decl: 68.775 },
];

test('Déclinaison magnétique WMM2025', () => {
  const date = new Date('2025-01-01T00:00:00Z');
  for (const r of WMM_REF) {
    const { declination, inRange } = magneticDeclination(r.lat, r.lon, date);
    assert.ok(inRange);
    assert.ok(Math.abs(declination - r.decl) < 0.01, `(${r.lat}, ${r.lon}) : ${declination.toFixed(3)} ≠ ${r.decl}`);
  }
  assert.equal(magneticDeclination(48.85, 2.35, new Date('2031-06-01')).inRange, false);
});
