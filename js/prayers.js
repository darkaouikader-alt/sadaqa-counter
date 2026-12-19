// Onglet Prières : journée à cocher, calendrier mensuel, statistiques, rappels, horaires de mosquée.

import { store } from './storage.js';
import { toast, haptic, goToTab, confirmDialog } from './ui.js';
import { addMissedDay } from './qada.js';
import {
  PRAYERS, METHODS, prayerTimesForDate, prayerStats, dayKey, keyToDate, addDays, countMask, buildIcs,
} from './prayer-times.js';

const $ = (id) => document.getElementById(id);
const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const shortDateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
let hijriFmt = null;
try { hijriFmt = new Intl.DateTimeFormat('fr-FR-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { /* calendrier non pris en charge */ }

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtTime = (d) => timeFmt.format(d);
const pct = (r) => (r == null ? '—' : `${Math.round(r * 100)} %`);
const REMINDER_WINDOW = 20 * 60000; // bandeau affiché jusqu'à 20 min après l'heure

const ui = {
  visible: false,
  month: null,          // 1er jour du mois affiché
  dialogKey: null,      // jour ouvert dans la fenêtre d'édition
  dayAdded: null,       // jour dont les oublis viennent d'être ajoutés aux rattrapages
  tick: 0,
  reminderTimer: 0,
  notified: new Set(),  // rappels déjà montrés ('AAAA-MM-JJ-fajr')
};

/* ====================== Données ====================== */
const loc = () => store.state.location;
const settings = () => store.state.prayerSettings;
const timesFor = (date) => (loc() ? prayerTimesForDate(date, loc().lat, loc().lon, settings()) : null);
const maskOf = (key) => store.state.prayers[key] || 0;

function setPrayer(key, index, done) {
  store.update((s) => {
    const m = s.prayers[key] || 0;
    const next = done ? m | (1 << index) : m & ~(1 << index);
    if (next) s.prayers[key] = next; else delete s.prayers[key];
  });
}

/** Prières dont l'heure est passée aujourd'hui (pour ne pas pénaliser celles à venir). */
function duesToday(now, times) {
  if (!times) return 5;
  return PRAYERS.filter((p) => times[p.key] <= now).length;
}

/** Prochaine prière (aujourd'hui ou Fajr de demain) et prière en cours. */
function nextAndCurrent(now) {
  const t = timesFor(now);
  if (!t) return null;
  let current = null;
  for (let i = PRAYERS.length - 1; i >= 0; i--) {
    if (t[PRAYERS[i].key] <= now) { current = i; break; }
  }
  // Fajr se termine au lever du soleil : après, ce n'est plus « en cours »
  if (current === 0 && now >= t.sunrise) current = null;
  for (let i = 0; i < PRAYERS.length; i++) {
    if (t[PRAYERS[i].key] > now) return { index: i, at: t[PRAYERS[i].key], current, times: t };
  }
  const tomorrow = timesFor(addDays(now, 1));
  return { index: 0, at: tomorrow.fajr, current, times: t, tomorrow: true };
}

function inText(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/* ====================== Rendu ====================== */
function render() {
  const now = new Date();
  const todayKey = dayKey(now);
  $('pr-date').textContent = cap(dateFmt.format(now));
  $('pr-hijri').textContent = hijriFmt ? `${hijriFmt.format(now)} (calendrier Umm al-Qura)` : '';

  const hasLoc = !!loc();
  $('pr-noloc').hidden = hasLoc;
  $('pr-place').textContent = hasLoc
    ? `${loc().label || 'Ma position'} · ${METHODS[settings().method].label}${settings().asr === 'hanafi' ? ' · Asr hanafite' : ''}`
    : 'Horaires indisponibles sans position';

  // Prochaine prière
  const nc = hasLoc ? nextAndCurrent(now) : null;
  const nextEl = $('pr-next');
  if (nc) {
    const p = PRAYERS[nc.index];
    nextEl.hidden = false;
    nextEl.innerHTML = '<span class="k">Prochaine prière</span><span class="v"></span><span class="e"></span>';
    nextEl.querySelector('.v').textContent = `${p.name} · ${fmtTime(nc.at)}`;
    nextEl.querySelector('.e').textContent = `dans ${inText(nc.at - now)}${nc.tomorrow ? ' (demain)' : ''}`;
  } else nextEl.hidden = true;

  // Liste du jour
  const t = timesFor(now);
  const mask = maskOf(todayKey);
  const list = $('pr-list');
  list.replaceChildren(...PRAYERS.map((p, i) => prayerRow(p, i, mask, t, todayKey, now, nc?.current === i)));
  $('pr-today-count').textContent = `${countMask(mask)}/5`;
  $('pr-sunrise').textContent = t ? `Lever du soleil (Chourouq) : ${fmtTime(t.sunrise)} — fin de Fajr` : '';

  renderCalendar(now);
  renderStats(now, t);
  renderSettings(t);
  renderIcsInfo();
  if (ui.dialogKey) renderDayDialog();
}

function prayerRow(p, i, mask, t, key, now, isCurrent) {
  const done = !!((mask >> i) & 1);
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `pr-row${done ? ' done' : ''}${isCurrent ? ' current' : ''}`;
  b.setAttribute('role', 'checkbox');
  b.setAttribute('aria-checked', String(done));
  const time = t ? t[p.key] : null;
  const status = !time ? '' : done ? 'faite' : isCurrent ? 'en cours' : time > now ? 'à venir' : 'passée';
  b.innerHTML = '<span class="chk" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'
    + '<span class="nm"><span class="fr"></span><span class="ar" lang="ar"></span></span>'
    + '<span class="tm"><span class="h"></span><span class="st"></span></span>';
  b.querySelector('.fr').textContent = p.name;
  b.querySelector('.ar').textContent = p.ar;
  b.querySelector('.h').textContent = time ? fmtTime(time) : '—';
  b.querySelector('.st').textContent = status;
  b.addEventListener('click', () => {
    haptic();
    setPrayer(key, i, !done);
    if (!done && countMask(maskOf(key)) === 5) toast('Les 5 prières du jour sont faites. Mâ châ’ Allâh !', { duration: 3000 });
  });
  li.appendChild(b);
  return li;
}

/* ---------- Calendrier ---------- */
function renderCalendar(now) {
  const first = ui.month;
  $('cal-title').textContent = cap(monthFmt.format(first));
  const todayKey = dayKey(now);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  $('cal-next').disabled = first >= thisMonth;

  const grid = $('cal-grid');
  const cells = [];
  const lead = (first.getDay() + 6) % 7; // semaine du lundi au dimanche
  for (let i = 0; i < lead; i++) cells.push(Object.assign(document.createElement('span'), { className: 'cal-pad' }));
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(first.getFullYear(), first.getMonth(), d);
    const key = dayKey(date);
    const n = countMask(maskOf(key));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cal-day lvl-${n}${key === todayKey ? ' today' : ''}`;
    b.textContent = d;
    const future = key > todayKey;
    b.disabled = future;
    b.setAttribute('aria-label', `${dateFmt.format(date)} : ${n} prière${n > 1 ? 's' : ''} sur 5`);
    if (!future) b.addEventListener('click', () => openDay(key));
    cells.push(b);
  }
  grid.replaceChildren(...cells);
}

/* ---------- Fenêtre d'édition d'un jour ---------- */
function openDay(key) {
  ui.dialogKey = key;
  renderDayDialog();
  const dlg = $('dlg-day');
  if (!dlg.open) dlg.showModal();
}

function renderDayDialog() {
  const key = ui.dialogKey;
  const date = keyToDate(key);
  $('day-title').textContent = cap(dateFmt.format(date));
  const t = timesFor(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12));
  const now = new Date();
  $('day-list').replaceChildren(...PRAYERS.map((p, i) => prayerRow(p, i, maskOf(key), t, key, key === dayKey(now) ? now : addDays(date, 2), false)));
  // Jour passé : proposer d'ajouter les prières non faites aux rattrapages
  const missed = key < dayKey(now) ? PRAYERS.map((_, i) => i).filter((i) => !(maskOf(key) & (1 << i))) : [];
  const btn = $('day-to-qada');
  btn.hidden = !missed.length || ui.dayAdded === key;
  btn.textContent = `Ajouter ${missed.length === 1 ? 'la prière non faite' : `les ${missed.length} prières non faites`} aux rattrapages`;
  btn.onclick = () => {
    addMissedDay(missed, shortDateFmt.format(date));
    ui.dayAdded = key;
    btn.hidden = true;
  };
}

/* ---------- Statistiques ---------- */
function renderStats(now, t) {
  const s = prayerStats(store.state.prayers, now, duesToday(now, t));
  $('ps-today').textContent = `${s.today}/5`;
  $('ps-week').textContent = pct(s.week.rate);
  $('ps-month').textContent = pct(s.month.rate);
  $('ps-streak').textContent = `${s.streak} j`;
  $('ps-best').textContent = `${s.bestStreak} j`;

  const bars = $('ps-bars');
  bars.replaceChildren(...PRAYERS.map((p, i) => {
    const r = s.month.perPrayer[i];
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = '<span class="bl"></span><span class="bt"><span class="bf"></span></span><span class="bv"></span>';
    row.querySelector('.bl').textContent = p.name;
    row.querySelector('.bf').style.width = `${Math.round((r ?? 0) * 100)}%`;
    row.querySelector('.bv').textContent = pct(r);
    return row;
  }));

  // Prière la plus souvent manquée (30 j), seulement s'il y a assez de données
  const rates = s.month.perPrayer.map((r, i) => ({ r, i })).filter((x) => x.r != null);
  const worst = rates.length && s.month.due >= 10 ? rates.reduce((a, b) => (b.r < a.r ? b : a)) : null;
  $('ps-worst').textContent = worst && worst.r < 1
    ? `À renforcer : ${PRAYERS[worst.i].name} (${pct(worst.r)} sur 30 jours).`
    : s.month.due >= 10 ? 'Toutes les prières sont faites sur 30 jours. Mâ châ’ Allâh !' : 'Les statistiques se remplissent au fil des jours.';
}

/* ---------- Réglages des horaires ---------- */
function renderSettings(t) {
  const st = settings();
  if (document.activeElement !== $('pr-method')) $('pr-method').value = st.method;
  if (document.activeElement !== $('pr-asr')) $('pr-asr').value = st.asr;
  if (document.activeElement !== $('pr-mosque')) $('pr-mosque').value = st.mosque;
  const link = $('pr-mosque-link');
  const url = /^https:\/\/(www\.)?mawaqit\.net\//i.test(st.mosque.trim()) ? st.mosque.trim() : 'https://mawaqit.net/';
  link.href = url;
  link.textContent = url === 'https://mawaqit.net/' ? 'Ouvrir mawaqit.net' : 'Ouvrir ma mosquée sur Mawaqit';
  $('pr-inapp').checked = st.inAppReminder;
  if (document.activeElement !== $('pr-alarm')) $('pr-alarm').value = String(st.alarmMinutes);

  // Horaires bruts (sans ajustement) pour afficher le calcul à côté de l'heure finale
  const raw = loc() ? prayerTimesForDate(new Date(), loc().lat, loc().lon, { method: st.method, asr: st.asr }) : null;
  const rows = $('pr-adjust');
  if (rows.querySelector('input:focus')) return; // ne pas reconstruire pendant une saisie d'heure
  rows.replaceChildren(...PRAYERS.map((p, i) => {
    const row = document.createElement('div');
    row.className = 'adj-row';
    row.innerHTML = `<span class="an"><strong></strong><small></small></span>
      <span class="stepper"><button type="button" class="btn btn-small" data-d="-1" aria-label="Retirer une minute">−</button><span class="ov"></span><button type="button" class="btn btn-small" data-d="1" aria-label="Ajouter une minute">+</button></span>
      <input class="input fx" type="time" aria-label="Heure fixe pour ${p.name}">`;
    row.querySelector('strong').textContent = p.name;
    row.querySelector('small').textContent = raw ? `calcul ${fmtTime(raw[p.key])} → ${fmtTime(t[p.key])}` : '';
    const off = st.offsets[i];
    row.querySelector('.ov').textContent = `${off > 0 ? '+' : off < 0 ? '−' : ''}${Math.abs(off)} min`;
    const fx = row.querySelector('.fx');
    fx.value = st.fixed[i] ? st.fixed[i].padStart(5, '0') : '';
    row.classList.toggle('fixed', !!st.fixed[i]);
    row.querySelectorAll('[data-d]').forEach((btn) => btn.addEventListener('click', () => {
      store.update((s) => {
        const v = s.prayerSettings.offsets[i] + Number(btn.dataset.d);
        s.prayerSettings.offsets[i] = Math.max(-120, Math.min(120, v));
      });
    }));
    fx.addEventListener('change', () => {
      store.update((s) => { s.prayerSettings.fixed[i] = /^\d{2}:\d{2}$/.test(fx.value) ? fx.value : ''; });
    });
    return row;
  }));
}

/* ---------- Rappels ---------- */
function renderIcsInfo() {
  const until = settings().icsUntil;
  const today = dayKey(new Date());
  const info = $('pr-ics-info');
  if (until && until >= today) {
    info.textContent = `Rappels déjà ajoutés au Calendrier jusqu’au ${shortDateFmt.format(keyToDate(until))}. Le prochain export reprendra le lendemain.`;
    $('pr-ics-restart').hidden = false;
  } else {
    info.textContent = until ? 'Tes rappels du Calendrier sont terminés : exporte les 30 jours suivants.' : 'Pas encore de rappels dans le Calendrier.';
    $('pr-ics-restart').hidden = true;
  }
}

async function exportIcs() {
  if (!loc()) { toast('Choisis d’abord ta position.'); return; }
  const today = keyToDate(dayKey(new Date()));
  const until = settings().icsUntil;
  const start = until && until >= dayKey(today) ? addDays(keyToDate(until), 1) : today;
  const days = 30;
  const ics = buildIcs({
    start, days, lat: loc().lat, lon: loc().lon, settings: settings(),
    alarmMinutes: settings().alarmMinutes, place: loc().label || '',
  });
  const name = `prieres-${dayKey(start)}.ics`;
  // Fichier téléchargé directement (pas la feuille de partage) : Safari propose alors
  // d'ajouter les événements au Calendrier.
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  const end = addDays(start, days - 1);
  store.update((s) => { s.prayerSettings.icsUntil = dayKey(end); });
  toast(`Calendrier du ${shortDateFmt.format(start)} au ${shortDateFmt.format(end)} prêt : touche « Ajouter tout ».`, { duration: 5000 });
}

/** Bandeau dans l'app à l'heure de la prière (quand l'app est ouverte). */
function scheduleReminder() {
  clearTimeout(ui.reminderTimer);
  if (!loc() || !settings().inAppReminder || document.hidden) return;
  const now = new Date();
  const t = timesFor(now);
  // Une prière vient de commencer (fenêtre de 20 min) et n'est pas cochée ?
  PRAYERS.forEach((p, i) => {
    const at = t[p.key];
    const id = `${dayKey(now)}-${p.key}`;
    if (at <= now && now - at < REMINDER_WINDOW && !ui.notified.has(id) && !((maskOf(dayKey(now)) >> i) & 1)) {
      ui.notified.add(id);
      toast(`🕌 C'est l'heure de ${p.name} (${fmtTime(at)})`, {
        action: ui.visible ? 'J’ai prié' : 'Voir',
        duration: 15000,
        onAction: () => (ui.visible ? setPrayer(dayKey(now), i, true) : goToTab('prayers')),
      });
    }
  });
  const nc = nextAndCurrent(now);
  if (nc) ui.reminderTimer = setTimeout(() => { render(); scheduleReminder(); }, Math.min(nc.at - now + 1000, 6 * 3600e3));
}

/* ====================== Initialisation ====================== */
export function initPrayers() {
  const now = new Date();
  ui.month = new Date(now.getFullYear(), now.getMonth(), 1);

  // Méthodes de calcul
  $('pr-method').replaceChildren(...Object.entries(METHODS).map(([k, m]) => Object.assign(document.createElement('option'), { value: k, textContent: m.label })));

  $('cal-prev').addEventListener('click', () => { ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() - 1, 1); render(); });
  $('cal-next').addEventListener('click', () => { ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + 1, 1); render(); });
  $('dlg-day').addEventListener('close', () => { ui.dialogKey = null; ui.dayAdded = null; });
  $('pr-noloc-btn').addEventListener('click', () => goToTab('qibla', 'loc-title'));

  $('pr-method').addEventListener('change', (e) => store.update((s) => { s.prayerSettings.method = e.target.value; }));
  $('pr-asr').addEventListener('change', (e) => store.update((s) => { s.prayerSettings.asr = e.target.value; }));
  $('pr-mosque').addEventListener('change', (e) => store.update((s) => { s.prayerSettings.mosque = e.target.value.trim(); }));
  $('pr-inapp').addEventListener('change', (e) => { store.update((s) => { s.prayerSettings.inAppReminder = e.target.checked; }); scheduleReminder(); });
  $('pr-alarm').addEventListener('change', (e) => store.update((s) => { s.prayerSettings.alarmMinutes = Number(e.target.value); }));
  $('pr-reset-adjust').addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Réinitialiser les ajustements ?', text: 'Les décalages et heures fixes des 5 prières seront remis à zéro.', ok: 'Réinitialiser' });
    if (ok) store.update((s) => { s.prayerSettings.offsets = [0, 0, 0, 0, 0]; s.prayerSettings.fixed = ['', '', '', '', '']; });
  });
  $('pr-adjust').addEventListener('focusout', () => setTimeout(render, 0)); // rafraîchit après une saisie d'heure
  $('pr-ics').addEventListener('click', exportIcs);
  $('pr-ics-restart').addEventListener('click', () => store.update((s) => { s.prayerSettings.icsUntil = null; }));

  store.subscribe(() => { render(); scheduleReminder(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    render();
    scheduleReminder();
  });
  render();
  scheduleReminder();

  return {
    onShow() {
      ui.visible = true;
      render();
      clearInterval(ui.tick);
      ui.tick = setInterval(() => { if (!document.hidden) render(); }, 30_000); // compte à rebours
    },
    onHide() {
      ui.visible = false;
      clearInterval(ui.tick);
    },
  };
}
