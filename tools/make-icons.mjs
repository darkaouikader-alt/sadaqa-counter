// Génère les icônes PNG (180, 192, 512 et 512 « maskable ») à partir de icons/icon.svg.
// Usage (une seule fois, sur ordinateur) :
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/make-icons.mjs
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = await readFile(join(root, 'icons/icon.svg'), 'utf8');
const OUT = [
  ['icon-180.png', 180, 1],          // apple-touch-icon (iOS arrondit les coins lui-même)
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.86], // marge de sécurité pour les icônes « maskable » (Android)
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, scale] of OUT) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * scale);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#05291B;width:${size}px;height:${size}px;display:grid;place-items:center;overflow:hidden">
    <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body></html>`);
  await page.screenshot({ path: join(root, 'icons', name), clip: { x: 0, y: 0, width: size, height: size } });
  console.log('✓ icons/' + name);
}
await browser.close();
