// Point d'entrée : onglets, stockage persistant, service worker (mode hors ligne).

import { store } from './storage.js';
import { initCounter } from './counter.js';
import { initQibla } from './qibla.js';
import { toast } from './ui.js';

initCounter();
const qibla = initQibla();

/* ---------- Onglets (l'app s'ouvre toujours sur le Compteur) ---------- */
const tabs = [...document.querySelectorAll('[role="tab"]')];
function showTab(name) {
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  window.scrollTo({ top: 0 });
  if (name === 'qibla') qibla.onShow(); else qibla.onHide();
}
for (const t of tabs) t.addEventListener('click', () => showTab(t.dataset.tab));
showTab('counter');

/* ---------- Stockage persistant ---------- */
store.requestPersist().then((persisted) => {
  const info = document.getElementById('storage-info');
  const where = 'Données enregistrées uniquement sur cet appareil.';
  info.textContent = persisted === true ? `${where} Stockage persistant activé.`
    : persisted === false ? `${where} Stockage persistant non garanti : exporte une sauvegarde régulièrement.`
    : where;
});

/* ---------- Service worker ---------- */
if ('serviceWorker' in navigator && window.isSecureContext) {
  let refreshing = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return; // première installation : rien à recharger
    toast('Nouvelle version installée.', {
      action: 'Recharger',
      duration: 0,
      onAction: () => { refreshing = true; location.reload(); },
    });
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      // Vérifie les mises à jour à chaque retour dans l'app (iOS garde les PWA en mémoire).
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: 'GET_VERSION' }));
    } catch (err) {
      console.warn('Service worker non enregistré', err);
    }
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'VERSION') {
      document.getElementById('version-info').textContent = `Version de l'app : ${e.data.version} (hors ligne prêt)`;
    }
  });
}
