// Test de bout en bout en émulation iPhone (Playwright + Chromium) :
// compteur, sauvegarde, Qibla (capteur iOS simulé + mode démo), hors ligne. Captures dans docs/captures/.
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
    await page.waitForFunction(([sel, want]) => document.querySelector(sel)?.textContent.replace(/\s/g, ' ') === want, [sel, want], { timeout: 3000 });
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
await page.waitForTimeout(900);
await snap('1-compteur.png');
await snap('1b-compteur-page-entiere.png', { fullPage: true });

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
assert.ok(g1.includes('droite'), 'doit indiquer de tourner à droite : ' + g1 + ' | ' + await page.textContent('#d-src') + ' | ' + await page.textContent('#d-heading'));
for (let i = 0; i < 60; i++) { await heading(117, 10); await page.waitForTimeout(16); } // 117° magn. + ~2,1° = ~119° vrai
await page.waitForTimeout(1200);
assert.ok(await page.$eval('#compass', (el) => el.classList.contains('aligned')), 'halo aligné attendu');
step('boussole iOS simulée : guidage + alignement OK — ' + (await page.textContent('#d-decl')));
await snap('2-qibla-alignee.png');
await heading(117, -1);
await page.waitForSelector('.notice >> text=Calibration');
step('message de calibration OK');
await snap('3-qibla-calibration.png');

// --- Qibla : mode démo + ville ---
await page.fill('#city-input', 'jakar');
await page.click('#city-results button');
await page.waitForFunction(() => document.getElementById('q-angle').textContent.includes('295'));
await page.check('#demo-toggle');
await page.$eval('#demo-slider', (el) => { el.value = '200'; el.dispatchEvent(new Event('input')); });
await page.waitForTimeout(1200);
assert.ok((await page.textContent('#q-guidance')).includes('droite'));
step('recherche de ville + mode démo OK');
await snap('4-qibla-demo-jakarta.png');
await page.click('#q-locate');
await page.waitForFunction(() => document.getElementById('q-meta').textContent.includes('GPS'));
step('géolocalisation OK : ' + await page.textContent('#q-meta'));

// --- Hors ligne ---
await context.setOffline(true);
await page.reload();
await page.waitForSelector('#tap-btn');
await expectText('#due-amount', '3,50 €');
await page.tap('#tap-btn');
await page.tap('#tabbtn-qibla');
await page.waitForFunction(() => document.getElementById('q-angle').textContent.includes('119'));
const fontOk = await page.evaluate(() => document.fonts.check('700 34px Amiri', 'صدقة'));
step('hors ligne : rechargement, compteur et Qibla OK ; police Amiri chargée : ' + fontOk);
await snap('5-hors-ligne-qibla.png');

assert.deepEqual(errors, [], 'aucune erreur JS');
console.log('\n✅ Tous les tests e2e sont passés. Captures : docs/captures/');
await browser.close();
server.close();
