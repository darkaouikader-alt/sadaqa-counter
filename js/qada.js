// Onglet Rattrapage : compteur des prières à rattraper (qada), par prière.

import { store } from './storage.js';
import { toast, haptic, confirmDialog } from './ui.js';
import { PRAYERS } from './prayer-times.js';
import { UNITS, addOwed, markDone, setOwed, qadaSummary, planPerDay, cleanQada, freshQada } from './qada-core.js';

const $ = (id) => document.getElementById(id);
const nf = new Intl.NumberFormat('fr-FR');
const n = (v) => nf.format(v);
const plural = (v, one, many) => (Math.abs(v) <= 1 ? one : many);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const HISTORY_SHOWN = 8;

const q = () => store.state.qada;
let editIndex = null;

/** Applique une modification avec possibilité d'annuler via le toast. */
function change(mutator, message) {
  const before = JSON.parse(JSON.stringify(q()));
  let result;
  store.update((s) => { result = mutator(s.qada); });
  if (result === false || result === 0) return result;
  toast(message, {
    action: 'Annuler',
    duration: 4000,
    onAction: () => store.update((s) => { s.qada = cleanQada(before); }),
  });
  return result;
}

/* ---------- Affichage ---------- */
function render() {
  const data = q();
  const s = qadaSummary(data);

  $('qd-total').textContent = n(s.owed);
  $('qd-line').textContent = s.owed === 0 && s.done === 0
    ? 'Aucune prière à rattraper'
    : `${plural(s.owed, 'prière', 'prières')} à rattraper · ${n(s.done)} ${plural(s.done, 'rattrapée', 'rattrapées')}`
      + (s.today ? ` (${n(s.today)} aujourd'hui)` : '');
  $('qd-progress').hidden = s.progress == null;
  if (s.progress != null) {
    const p = s.owed === 0 ? 100 : Math.min(99, Math.floor(s.progress * 100));
    $('qd-progress-bar').style.width = `${p}%`;
    $('qd-progress-text').textContent = s.owed === 0 ? 'Tout est rattrapé, alhamdoulillah'
      : p === 0 && s.done > 0 ? 'Moins de 1 % rattrapé' : `${p} % rattrapé`;
  }

  // Lignes par prière
  const rows = $('qd-list');
  if (!rows.children.length) {
    PRAYERS.forEach((p, i) => {
      const li = document.createElement('li');
      li.className = 'qd-row';
      li.innerHTML = `<span class="qn"><strong>${p.name}</strong><span class="ar" lang="ar">${p.ar}</span><small></small></span>
        <button type="button" class="qc" aria-label="Corriger le nombre de ${p.name} à rattraper"></button>
        <button type="button" class="btn btn-small qplus" aria-label="Ajouter un ${p.name} à rattraper">+</button>
        <button type="button" class="btn btn-small btn-gold qdone">✓ Rattrapée</button>`;
      li.querySelector('.qdone').addEventListener('click', () => {
        if (change((d) => markDone(d, i), `${p.name} rattrapé. Qu'Allah l'accepte.`)) haptic(18);
      });
      li.querySelector('.qplus').addEventListener('click', () => {
        change((d) => addOwed(d, i, 1), `+1 ${p.name} à rattraper.`);
        haptic(10);
      });
      li.querySelector('.qc').addEventListener('click', () => openSet(i));
      rows.appendChild(li);
    });
  }
  PRAYERS.forEach((p, i) => {
    const li = rows.children[i];
    li.querySelector('.qc').textContent = n(data.owed[i]);
    li.querySelector('small').textContent = data.done[i] ? `${n(data.done[i])} ${plural(data.done[i], 'rattrapée', 'rattrapées')}` : '';
    li.querySelector('.qdone').disabled = data.owed[i] === 0;
    li.classList.toggle('zero', data.owed[i] === 0);
  });

  renderAddPreview();
  renderPlan(s.owed);
  renderHistory();
}

function readAdd() {
  const raw = Number($('qd-add-n').value);
  const unit = UNITS[$('qd-add-unit').value] || UNITS.days;
  if (!Number.isInteger(raw) || raw <= 0) return null;
  const each = raw * unit.days;
  return each > 0 && each <= 100_000 ? { raw, unit, each } : { tooBig: true };
}

function renderAddPreview() {
  const a = readAdd();
  const out = $('qd-add-preview');
  $('qd-add-btn').disabled = !a || a.tooBig;
  if (!a) { out.textContent = ''; return; }
  if (a.tooBig) { out.textContent = 'Nombre trop grand.'; return; }
  out.textContent = `→ +${n(a.each)} de chaque prière, soit ${n(a.each * 5)} au total.`;
}

function renderPlan(owed) {
  const days = q().stayDays;
  const input = $('qd-stay');
  if (document.activeElement !== input) input.value = days ?? '';
  const out = $('qd-plan');
  if (owed === 0) { out.textContent = 'Rien à rattraper pour l’instant.'; return; }
  if (!days) { out.textContent = 'Indique la durée de ton séjour pour savoir combien en rattraper chaque jour.'; return; }
  const perDay = planPerDay(owed, days);
  const data = q();
  const detail = PRAYERS.map((p, i) => (data.owed[i] ? `${p.name} ${n(Math.ceil(data.owed[i] / days))}` : null)).filter(Boolean).join(' · ');
  out.innerHTML = '';
  const strong = document.createElement('strong');
  strong.textContent = `${n(perDay)} ${plural(perDay, 'prière', 'prières')} par jour`;
  out.append('Pour tout rattraper en ', `${n(days)} ${plural(days, 'jour', 'jours')}`, ' : environ ', strong, '.');
  const small = document.createElement('span');
  small.className = 'small muted';
  small.style.display = 'block';
  small.textContent = `Soit par jour : ${detail}.`;
  out.append(small);
}

function renderHistory() {
  const list = $('qd-history');
  const items = q().log.slice(-HISTORY_SHOWN).reverse();
  if (!items.length) {
    list.innerHTML = '<p class="empty">Aucun mouvement pour l’instant.</p>';
    return;
  }
  list.replaceChildren(...items.map((e) => {
    const li = document.createElement('li');
    const name = e.i === -1 ? 'chaque prière' : PRAYERS[e.i].name;
    li.className = `item ${e.k === 'done' ? 'don' : 'tap'}`;
    const ic = document.createElement('span'); ic.className = 'ic';
    const lbl = document.createElement('span'); lbl.className = 'lbl';
    const t = document.createElement('span'); t.className = 't';
    if (e.k === 'done') { ic.textContent = '✓'; lbl.textContent = `${name} rattrapé`; }
    else if (e.k === 'add') { ic.textContent = '+'; lbl.textContent = `+${n(e.n)} ${name}`; }
    else { ic.textContent = '✎'; lbl.textContent = `${name} corrigé à ${n(e.n)}`; }
    t.textContent = timeFmt.format(new Date(e.t));
    li.append(ic, lbl, t);
    return li;
  }));
}

/* ---------- Correction d'un nombre ---------- */
function openSet(i) {
  editIndex = i;
  $('qd-set-title').textContent = `${PRAYERS[i].name} à rattraper`;
  const input = $('qd-set-input');
  input.value = q().owed[i];
  $('dlg-qada-set').showModal();
  input.select();
}

/* ---------- Initialisation ---------- */
export function initQada() {
  $('qd-add-unit').replaceChildren(...Object.entries(UNITS).map(([k, u]) =>
    Object.assign(document.createElement('option'), { value: k, textContent: u.label })));

  $('qd-add-n').addEventListener('input', renderAddPreview);
  $('qd-add-unit').addEventListener('change', renderAddPreview);
  $('qd-add-btn').addEventListener('click', async () => {
    const a = readAdd();
    if (!a || a.tooBig) return;
    if (a.each * 5 >= 500) {
      const ok = await confirmDialog({
        title: 'Ajouter ces prières ?',
        text: `${n(a.raw)} ${a.unit.label.replace(/ \(.*\)/, '')} = ${n(a.each)} de chaque prière (${n(a.each * 5)} au total) à rattraper.`,
        ok: 'Ajouter',
      });
      if (!ok) return;
    }
    change((d) => addOwed(d, -1, a.each), `+${n(a.each)} de chaque prière ajoutées.`);
    $('qd-add-n').value = '';
    renderAddPreview();
  });

  $('qd-stay').addEventListener('change', (e) => {
    const v = Number(e.target.value);
    store.update((s) => { s.qada.stayDays = Number.isInteger(v) && v > 0 && v <= 3650 ? v : null; });
  });

  $('dlg-qada-set').addEventListener('close', () => {
    const dlg = $('dlg-qada-set');
    if (dlg.returnValue !== 'ok' || editIndex == null) return;
    const v = Number($('qd-set-input').value);
    const i = editIndex;
    editIndex = null;
    if (!Number.isInteger(v) || v < 0) { toast('Nombre invalide.'); return; }
    change((d) => setOwed(d, i, v), `${PRAYERS[i].name} : ${n(v)} à rattraper.`);
  });

  $('qd-reset').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Remettre les rattrapages à zéro ?',
      text: 'Les compteurs de prières à rattraper et rattrapées seront effacés. Le compteur de sadaqa et le suivi des prières sont conservés.',
      ok: 'Remettre à zéro',
      danger: true,
    });
    if (ok) change((d) => { Object.assign(d, freshQada(), { stayDays: d.stayDays }); }, 'Rattrapages remis à zéro.');
  });

  store.subscribe(render);
  render();
  return { onShow: render, onHide() {} };
}

/** Ajoute aux rattrapages les prières non cochées d'un jour (utilisé par l'onglet Prières). */
export function addMissedDay(indices, label) {
  if (!indices.length) return;
  change((d) => { for (const i of indices) addOwed(d, i, 1); return indices.length; },
    `${indices.length} ${plural(indices.length, 'prière ajoutée', 'prières ajoutées')} aux rattrapages (${label}).`);
}
