// Test de bout en bout en émulation iPhone (Playwright + Chromium) :
// compteur, sauvegarde, Qibla (capteur iOS simulé + mode démo), prières, hors ligne.
// Captures dans docs/captures/.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tools/e2e.mjs
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(root, 'docs/captures');
await mkdir(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(join(root, normalize(p)));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('404'); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

const { defaultBrowserType, ...iphone } = devices['iPhone 13'];
const browser = await chromium.launch();
const context = await browser.newContext({ ...iphone, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true,
  permissions: ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer'], geolocation: { latitude: 48.8566, longitude: 2.3522, accuracy: 30 } });
const page = await context.newPage();
await page.clock.setFixedTime(new Date('2026-12-18T15:00:00+01:00')); // horaires reproductibles
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const step = (s) => console.log('•', s);
const snap = async (name, opts = {}) => {
  await page.evaluate(() => { window.scrollTo(0, 0); document.getElementById('toast').classList.remove('show'); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(shots, name), ...opts });
};
const expectText = async (sel, want) => {
  try {
    await page.waitForFunction(([sel, want]) => document.querySelector(sel)?.textContent.replace(/\s/g, ' ').includes(want), [sel, want], { timeout: 3000 });
  } catch { assert.fail(`${sel} : « ${await page.textContent(sel)} » au lieu de « ${want} »`); }
};

await page.goto(base);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => document.getElementById('version-info').textContent.includes('v'));
step('service worker actif : ' + await page.textContent('#version-info'));
assert.equal(await page.getAttribute('#tabbtn-counter', 'aria-selected'), 'true', "s'ouvre sur Compteur");

// --- Compteur ---
for (let i = 0; i < 4; i++) await page.tap('#tap-btn');
await expectText('#due-amount', '4,00 €');
await page.click('#undo-btn');
await expectText('#due-amount', '3,00 €');
step('taps + annuler OK');
await page.fill('#rate-input', '2'); await page.press('#rate-input', 'Enter');
await page.tap('#tap-btn');
await expectText('#due-amount', '5,00 €');
await page.click('#give-btn');
await page.fill('#give-input', '1,50');
await page.click('#dlg-give button[value="ok"]');
await page.waitForFunction(() => !document.getElementById('dlg-give').open);
await expectText('#due-amount', '3,50 €');
await expectText('#st-given', '1,50 €');
assert.equal(await page.textContent('#st-day'), '4');
step('tarif réglable + « J\'ai donné » + stats OK');
for (let i = 0; i < 4; i++) await page.tap('#tap-btn');
assert.equal(await page.$$eval('#history .item', (l) => l.length), 5, 'historique limité à 5');
await page.click('#history-more');
assert.equal(await page.$$eval('#history .item', (l) => l.length), 9);
await page.click('#history-less');
assert.equal(await page.$$eval('#history .item', (l) => l.length), 5);
step('historique : 5 éléments + Afficher plus / Réduire OK');
for (let i = 0; i < 4; i++) await page.click('#undo-btn');
await expectText('#due-amount', '3,50 €');
await page.waitForTimeout(900);
await snap('1-compteur.png');

// --- Sauvegarde ---
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-btn')]);
const backupPath = join(tmpdir(), 'sadaqa-e2e-sauvegarde.json');
await download.saveAs(backupPath);
const backup = JSON.parse(await readFile(backupPath, 'utf8'));
assert.equal(backup.app, 'sadaqa-counter');
assert.equal(backup.data.taps.length, 4);
step('export JSON OK (' + download.suggestedFilename() + ')');
await page.click('#reset-btn');
await page.click('#confirm-ok');
await expectText('#due-amount', '0,00 €');
await page.setInputFiles('#import-file', backupPath);
await page.click('#confirm-ok');
await expectText('#due-amount', '3,50 €');
step('remise à zéro + import OK');

// --- Qibla : capteur iOS simulé ---
await page.tap('#tabbtn-qibla');
await page.click('#q-start');
await page.waitForFunction(() => document.getElementById('q-angle').textContent.includes('119'));
const heading = (h, acc) => page.evaluate(([h, acc]) => {
  const e = new Event('deviceorientation');
  Object.assign(e, { webkitCompassHeading: h, webkitCompassAccuracy: acc, alpha: 0, beta: 0, gamma: 0 });
  window.dispatchEvent(e);
}, [h, acc]);
for (let i = 0; i < 40; i++) { await heading(60, 10); await page.waitForTimeout(16); }
await page.waitForTimeout(600);
const g1 = await page.textContent('#q-guidance');
assert.ok(g1.includes('droite'), 'doit indiquer de tourner à droite : ' + g1);
for (let i = 0; i < 60; i++) { await heading(117, 10); await page.waitForTimeout(16); } // 117° magn. + ~2,1° = ~119° vrai
await page.waitForTimeout(1200);
assert.ok(await page.$eval('#compass', (el) => el.classList.contains('aligned')), 'halo aligné attendu');
step('boussole iOS simulée : guidage + alignement OK — ' + (await page.textContent('#d-decl')));
await snap('3-qibla-alignee.png');
await heading(117, -1);
await page.waitForSelector('.notice >> text=Calibration');
step('message de calibration OK');

// --- Qibla : mode démo + ville ---
await page.fill('#city-input', 'jakar');
await page.click('#city-results button');
await page.waitForFunction(() => document.getElementById('q-angle').textContent.includes('295'));
await page.check('#demo-toggle');
await page.$eval('#demo-slider', (el) => { el.value = '200'; el.dispatchEvent(new Event('input')); });
await page.waitForTimeout(1200);
assert.ok((await page.textContent('#q-guidance')).includes('droite'));
step('recherche de ville + mode démo OK');
await page.click('#q-locate');
await page.waitForFunction(() => document.getElementById('q-meta').textContent.includes('GPS'));
step('géolocalisation OK : ' + await page.textContent('#q-meta'));

// --- Prières (18/12/2026, 15:00 à Paris, méthode UOIF) ---
await page.tap('#tabbtn-prayers');
await expectText('#pr-next', 'Maghrib · 16:55');
await expectText('#pr-next', 'dans 1 h 55');
const listTimes = await page.$$eval('#pr-list .h', (l) => l.map((e) => e.textContent));
assert.deepEqual(listTimes, ['07:22', '12:47', '14:38', '16:55', '18:13'], 'horaires du jour');
assert.ok(await page.$eval('#pr-list li:nth-child(3) .pr-row', (b) => b.classList.contains('current')), 'Asr en cours');
await page.click('#pr-list li:nth-child(1) .pr-row');
await page.click('#pr-list li:nth-child(2) .pr-row');
await expectText('#pr-today-count', '2/5');
await expectText('#ps-today', '2/5');
await expectText('#ps-week', '67 %'); // 2 faites sur 3 dues (Asr passé, pas encore coché)
step('cocher les prières du jour + stats OK');
// Corriger un jour passé depuis le calendrier : 5/5 le 15
await page.click('#cal-grid .cal-day:text-is("15")');
for (let i = 1; i <= 5; i++) await page.click(`#day-list li:nth-child(${i}) .pr-row`);
await page.click('#dlg-day button[value="ok"]');
assert.ok(await page.$eval('#cal-grid .cal-day:text-is("15")', (b) => b.classList.contains('lvl-5')));
assert.ok(await page.$eval('#cal-grid .cal-day:text-is("19")', (b) => b.disabled), 'jours futurs désactivés');
await expectText('#ps-best', '1 j');
step('calendrier : édition d\'un jour passé OK');
// Ajustement mosquée : Icha +2 min, Dhuhr fixé à 13:30
await page.click('#pr-adjust .adj-row:nth-child(5) [data-d="1"]');
await page.click('#pr-adjust .adj-row:nth-child(5) [data-d="1"]');
await page.fill('#pr-adjust .adj-row:nth-child(2) .fx', '13:30');
await page.$eval('#pr-adjust .adj-row:nth-child(2) .fx', (el) => el.dispatchEvent(new Event('change')));
await page.waitForFunction(() => [...document.querySelectorAll('#pr-list .h')].map((e) => e.textContent).join() === '07:22,13:30,14:38,16:55,18:15');
await page.click('#pr-date'); // quitte le champ d'heure
await expectText('#pr-adjust .adj-row:nth-child(5) .ov', '+2 min');
await expectText('#pr-adjust .adj-row:nth-child(5) small', '18:13 → 18:15');
await expectText('#pr-adjust .adj-row:nth-child(2) small', '12:47 → 13:30');
step('ajustements mosquée (décalage + heure fixe) OK');
await snap('2-prieres.png');
// Export calendrier
const [ics] = await Promise.all([page.waitForEvent('download'), page.click('#pr-ics')]);
const icsText = await readFile(await ics.path(), 'utf8');
assert.equal((icsText.match(/BEGIN:VEVENT/g) || []).length, 150);
assert.match(icsText, /DTSTART:20261218T171500Z/); // Icha ajustée à 18:15 heure de Paris = 17:15 UTC
assert.match(icsText, /DTSTART:20261218T123000Z/); // Dhuhr fixé à 13:30 = 12:30 UTC
step('export .ics OK (' + ics.suggestedFilename() + ', 150 événements) — ' + await page.textContent('#pr-ics-info'));

// --- Rattrapage ---
// Jour passé sans prière cochée → ajout aux rattrapages depuis le calendrier
await page.click('#cal-grid .cal-day:text-is("14")');
await expectText('#day-to-qada', 'les 5 prières non faites');
await page.click('#day-to-qada');
assert.ok(await page.$eval('#day-to-qada', (b) => b.hidden));
await page.click('#dlg-day button[value="ok"]');
await page.tap('#tabbtn-qada');
await expectText('#qd-total', '5');
// Ajout de 2 mois
await page.fill('#qd-add-n', '2');
await page.selectOption('#qd-add-unit', 'months');
await expectText('#qd-add-preview', '+60 de chaque prière, soit 300 au total');
await page.click('#qd-add-btn');
await expectText('#qd-total', '305');
// Rattraper un Fajr, annuler, puis le refaire
await page.click('#qd-list li:nth-child(1) .qdone');
await expectText('#qd-total', '304');
await expectText('#qd-line', "1 rattrapée (1 aujourd'hui)");
await page.click('#toast-action');
await expectText('#qd-total', '305');
await page.click('#qd-list li:nth-child(1) .qdone');
await page.click('#qd-list li:nth-child(1) .qdone');
await expectText('#qd-list li:nth-child(1) small', '2 rattrapées');
await expectText('#qd-list li:nth-child(1) .qc', '59');
// + un Dhuhr, correction d'Icha à 100
await page.click('#qd-list li:nth-child(2) .qplus');
await expectText('#qd-list li:nth-child(2) .qc', '62');
await page.click('#qd-list li:nth-child(5) .qc');
await page.fill('#qd-set-input', '100');
await page.click('#dlg-qada-set button[value="ok"]');
await expectText('#qd-total', '343');
// Planning du séjour : 10 jours
await page.fill('#qd-stay', '10');
await page.$eval('#qd-stay', (el) => el.dispatchEvent(new Event('change')));
await expectText('#qd-plan', '35 prières par jour');
await expectText('#qd-history', 'Icha corrigé à 100');
step('rattrapage : ajout depuis le calendrier, ajout en mois, rattrapée + annuler, correction, planning OK');
await snap('4-rattrapage.png');

// --- Rappel dans l'app à l'heure de Maghrib ---
await page.clock.setFixedTime(new Date('2026-12-18T16:56:00+01:00'));
await page.reload();
await page.waitForSelector('#tap-btn');
await expectText('#toast-text', "C'est l'heure de Maghrib");
step('rappel dans l\'app à l\'heure de la prière OK');

// --- Hors ligne ---
await context.setOffline(true);
await page.reload();
await page.waitForSelector('#tap-btn');
await expectText('#due-amount', '3,50 €');
await page.tap('#tabbtn-prayers');
await expectText('#pr-today-count', '2/5');
await page.tap('#tabbtn-qada');
await expectText('#qd-total', '343');
await page.tap('#tabbtn-qibla');
await page.waitForFunction(() => document.getElementById('q-angle').textContent.includes('119'));
const fontOk = await page.evaluate(() => document.fonts.check('700 34px Amiri', 'صدقة'));
step('hors ligne : rechargement, compteur, prières, rattrapage et Qibla OK ; police Amiri chargée : ' + fontOk);

assert.deepEqual(errors, [], 'aucune erreur JS');
console.log('\n✅ Tous les tests e2e sont passés. Captures : docs/captures/');
await browser.close();
server.close();
