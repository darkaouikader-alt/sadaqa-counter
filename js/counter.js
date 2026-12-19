// Onglet Compteur : taps, annulation, dons, statistiques, historique, réglages, sauvegarde.

import { store } from './storage.js';
import {
  formatEuro, formatEuroShort, parseEuroToCents, centsToInput, toast, confirmDialog, haptic, saveFile,
} from './ui.js';

const $ = (id) => document.getElementById(id);
const PAGE = 5;        // éléments visibles au départ
const PAGE_MORE = 10;  // éléments ajoutés à chaque « Afficher plus »
let historyLimit = PAGE;

/* ---------- Calculs ---------- */
const sum = (arr) => arr.reduce((acc, e) => acc + e.c, 0);

function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
function startOfWeek(d = new Date()) { // semaine du lundi au dimanche
  const x = new Date(startOfDay(d));
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x.getTime();
}
function startOfMonth(d = new Date()) { const x = new Date(startOfDay(d)); x.setDate(1); return x.getTime(); }

export function computeStats(s, now = new Date()) {
  const since = (t0) => {
    const list = s.taps.filter((e) => e.t >= t0);
    return { count: list.length, cents: sum(list) };
  };
  const owedTotal = sum(s.taps);
  const given = sum(s.donations);
  return {
    day: since(startOfDay(now)),
    week: since(startOfWeek(now)),
    month: since(startOfMonth(now)),
    allCount: s.taps.length,
    owedTotal,
    given,
    due: owedTotal - given,
  };
}

/* ---------- Rendu ---------- */
const plural = (n, one, many) => (Math.abs(n) >= 2 ? many : one);

function render(s) {
  const st = computeStats(s);
  const due = $('due-amount');
  if (st.due >= 0) {
    due.textContent = formatEuro(st.due);
    due.classList.remove('credit');
    $('due-label').firstChild.textContent = 'Montant dû · ';
  } else {
    due.textContent = formatEuro(-st.due);
    due.classList.add('credit');
    $('due-label').firstChild.textContent = "Donné d'avance · ";
  }
  // Nombre de gros mots « en attente » : part du dû exprimée au tarif actuel
  const rate = s.settings.rateCents;
  const pending = st.due > 0 ? Math.ceil(st.due / rate - 1e-9) : 0;
  $('count-total').textContent = pending;
  $('count-word').textContent = plural(pending, 'gros mot', 'gros mots');

  $('st-day').textContent = st.day.count;
  $('st-day-e').textContent = formatEuroShort(st.day.cents);
  $('st-week').textContent = st.week.count;
  $('st-week-e').textContent = formatEuroShort(st.week.cents);
  $('st-month').textContent = st.month.count;
  $('st-month-e').textContent = formatEuroShort(st.month.cents);
  $('st-given').textContent = formatEuroShort(st.given);
  $('st-all').textContent = st.allCount;

  $('undo-btn').disabled = s.taps.length === 0;

  const rateInput = $('rate-input');
  if (document.activeElement !== rateInput) rateInput.value = centsToInput(rate);

  $('backup-info').textContent = s.lastBackup
    ? `Dernière sauvegarde exportée : ${new Date(s.lastBackup).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}`
    : 'Aucune sauvegarde exportée pour l’instant. Pense à en faire une de temps en temps.';

  renderHistory(s);
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

function dayLabel(t) {
  const d0 = startOfDay(new Date(t));
  const today = startOfDay();
  if (d0 === today) return "Aujourd'hui";
  if (d0 === startOfDay(new Date(today - 12 * 3600e3))) return 'Hier';
  const s = dayFmt.format(t).replace(` ${new Date().getFullYear()}`, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function renderHistory(s) {
  const events = [
    ...s.taps.map((e, i) => ({ ...e, kind: 'tap', i })),
    ...s.donations.map((e, i) => ({ ...e, kind: 'don', i })),
  ].sort((a, b) => b.t - a.t);

  // Totaux par jour (sur tout l'historique, pas seulement la partie affichée)
  const perDay = new Map();
  for (const e of events) {
    const k = startOfDay(new Date(e.t));
    const d = perDay.get(k) || { taps: 0, cents: 0, given: 0 };
    if (e.kind === 'tap') { d.taps++; d.cents += e.c; } else d.given += e.c;
    perDay.set(k, d);
  }

  const list = $('history');
  const frag = document.createDocumentFragment();
  let currentDay = null;
  for (const e of events.slice(0, historyLimit)) {
    const k = startOfDay(new Date(e.t));
    if (k !== currentDay) {
      currentDay = k;
      const d = perDay.get(k);
      const li = document.createElement('li');
      li.className = 'day';
      const parts = [];
      if (d.taps) parts.push(`${d.taps} ${plural(d.taps, 'gros mot', 'gros mots')} · ${formatEuroShort(d.cents)}`);
      if (d.given) parts.push(`donné ${formatEuroShort(d.given)}`);
      li.innerHTML = '<span></span><span></span>';
      li.children[0].textContent = dayLabel(e.t);
      li.children[1].textContent = parts.join(' — ');
      frag.appendChild(li);
    }
    const li = document.createElement('li');
    li.className = `item ${e.kind}`;
    const isTap = e.kind === 'tap';
    li.innerHTML = `<span class="ic">${isTap ? '+1' : '✓'}</span><span class="lbl"></span><span class="t"></span><span class="amt"></span>`;
    li.querySelector('.lbl').textContent = isTap ? 'Gros mot' : 'Don versé';
    li.querySelector('.t').textContent = timeFmt.format(e.t);
    li.querySelector('.amt').textContent = `${isTap ? '+' : '−'}${formatEuro(e.c)}`;
    if (!isTap) {
      const del = document.createElement('button');
      del.className = 'del';
      del.type = 'button';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Supprimer ce don');
      del.addEventListener('click', () => deleteDonation(e));
      li.appendChild(del);
    }
    frag.appendChild(li);
  }
  list.replaceChildren(frag);
  $('history-empty').hidden = events.length > 0;
  const remaining = events.length - historyLimit;
  $('history-more').hidden = remaining <= 0;
  $('history-more').textContent = `Afficher plus (${Math.max(remaining, 0)} restant${remaining > 1 ? 's' : ''})`;
  $('history-less').hidden = historyLimit <= PAGE || events.length <= PAGE;
}

/* ---------- Actions ---------- */
function animateTap(cents) {
  const zone = $('tap-zone');
  zone.classList.remove('flash'); void zone.offsetWidth; zone.classList.add('flash');

  const ring = document.createElement('span');
  ring.className = 'ripple';
  zone.appendChild(ring);
  ring.addEventListener('animationend', () => ring.remove());

  const plus = document.createElement('span');
  plus.className = 'float-plus';
  plus.textContent = `+${formatEuroShort(cents)}`;
  zone.appendChild(plus);
  plus.addEventListener('animationend', () => plus.remove());

  const orn = $('tap-ornament');
  orn.dataset.rot = String((Number(orn.dataset.rot) || 0) + 45);
  orn.style.transform = `rotate(${orn.dataset.rot}deg)`;

  for (const el of [$('due-amount'), $('count-total')]) {
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
}

function tap() {
  haptic();
  const cents = store.state.settings.rateCents;
  store.update((s) => s.taps.push({ t: Date.now(), c: cents }));
  animateTap(cents);
}

function undo() {
  const last = store.state.taps.at(-1);
  if (!last) return;
  store.update((s) => s.taps.pop());
  toast(`Dernier gros mot retiré (${timeFmt.format(last.t)})`, {
    action: 'Rétablir',
    onAction: () => store.update((s) => { s.taps.push(last); s.taps.sort((a, b) => a.t - b.t); }),
    duration: 4000,
  });
}

function give() {
  const dlg = $('dlg-give');
  const input = $('give-input');
  const due = computeStats(store.state).due;
  $('give-text').textContent = due > 0
    ? `Montant dû : ${formatEuro(due)}. Combien as-tu versé ?`
    : 'Combien as-tu versé ? (le surplus est compté comme don d’avance)';
  input.value = due > 0 ? centsToInput(due) : '';
  dlg.returnValue = '';
  dlg.showModal();
  setTimeout(() => { input.focus(); input.select(); }, 50);
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'ok') return;
    const cents = parseEuroToCents(input.value);
    if (!Number.isFinite(cents) || cents <= 0) {
      toast('Montant invalide.');
      return;
    }
    store.update((s) => s.donations.push({ t: Date.now(), c: cents }));
    haptic();
    toast(`Don de ${formatEuro(cents)} enregistré. Qu'Allah l'accepte.`, { duration: 3200 });
  }, { once: true });
}

async function deleteDonation(e) {
  const ok = await confirmDialog({
    title: 'Supprimer ce don ?',
    text: `${formatEuro(e.c)} — ${dayLabel(e.t)} à ${timeFmt.format(e.t)}`,
    ok: 'Supprimer',
    danger: true,
  });
  if (!ok) return;
  store.update((s) => {
    const idx = s.donations.findIndex((d) => d.t === e.t && d.c === e.c);
    if (idx >= 0) s.donations.splice(idx, 1);
  });
}

function saveRate() {
  const input = $('rate-input');
  const cents = parseEuroToCents(input.value);
  if (!Number.isFinite(cents) || cents <= 0 || cents > 1_000_000) {
    toast('Montant invalide.');
    input.value = centsToInput(store.state.settings.rateCents);
    return;
  }
  if (cents !== store.state.settings.rateCents) {
    store.update((s) => { s.settings.rateCents = cents; });
    toast(`Nouveau tarif : ${formatEuro(cents)} par gros mot`);
  }
  input.value = centsToInput(cents);
}

/* ---------- Sauvegarde ---------- */
async function exportBackup() {
  const date = new Date().toISOString().slice(0, 10);
  const done = await saveFile(store.exportJSON(), `sadaqa-sauvegarde-${date}.json`, 'application/json');
  if (!done) return;
  store.update((s) => { s.lastBackup = Date.now(); });
  toast('Sauvegarde exportée.');
}

async function importBackup(file) {
  if (!file) return;
  let next;
  try {
    next = store.parseBackup(await file.text());
  } catch (err) {
    toast(err.message || 'Import impossible.', { duration: 4000 });
    return;
  }
  const st = computeStats(next);
  const days = Object.keys(next.prayers).length;
  const qd = next.qada.owed.reduce((a, b) => a + b, 0);
  const ok = await confirmDialog({
    title: 'Remplacer les données ?',
    text: `La sauvegarde contient ${st.allCount} ${plural(st.allCount, 'gros mot', 'gros mots')}, ${next.donations.length} ${plural(next.donations.length, 'don', 'dons')} (total donné : ${formatEuro(st.given)}), ${days} ${plural(days, 'jour', 'jours')} de prières et ${qd} ${plural(qd, 'prière', 'prières')} à rattraper. Les données actuelles seront remplacées.`,
    ok: 'Importer',
  });
  if (!ok) return;
  store.replace(next);
  toast('Sauvegarde importée.');
}

async function reset() {
  const ok = await confirmDialog({
    title: 'Remise à zéro du compteur',
    text: "Les gros mots et les dons seront effacés définitivement. Le suivi des prières et les rattrapages sont conservés. Exporte d'abord une sauvegarde si tu veux garder l'historique.",
    ok: 'Tout effacer',
    danger: true,
  });
  if (!ok) return;
  store.reset();
  historyLimit = PAGE;
  toast('Compteur remis à zéro.');
}

/* ---------- Initialisation ---------- */
export function initCounter() {
  const btn = $('tap-btn');
  // On compte sur « click » (pas de faux tap si on fait défiler en partant du bouton) ;
  // grâce à touch-action: manipulation, iOS n'ajoute aucun délai.
  btn.addEventListener('click', tap);
  btn.addEventListener('pointerdown', () => btn.classList.add('pressed'));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    btn.addEventListener(ev, () => setTimeout(() => btn.classList.remove('pressed'), 90));
  }
  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  $('undo-btn').addEventListener('click', undo);
  $('give-btn').addEventListener('click', give);
  $('reset-btn').addEventListener('click', reset);
  $('export-btn').addEventListener('click', exportBackup);
  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', (e) => { importBackup(e.target.files[0]); e.target.value = ''; });
  $('history-more').addEventListener('click', () => { historyLimit += PAGE_MORE; render(store.state); });
  $('history-less').addEventListener('click', () => {
    historyLimit = PAGE;
    render(store.state);
    $('hist-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const rate = $('rate-input');
  rate.addEventListener('change', saveRate);
  rate.addEventListener('keydown', (e) => { if (e.key === 'Enter') rate.blur(); });

  store.subscribe(render);
  render(store.state);

  // Rafraîchit les stats « aujourd'hui / semaine / mois » après minuit ou au retour dans l'app
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(store.state); });
}
