// Petits utilitaires d'interface partagés : format monétaire, toast, confirmation, retour haptique.

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euroInt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

export const formatEuro = (cents) => euro.format(cents / 100);
/** « 5 € » pour un montant rond, sinon « 1,50 € ». */
export const formatEuroShort = (cents) => (cents % 100 === 0 ? euroInt.format(cents / 100) : euro.format(cents / 100));

/** « 12,5 » / « 12.50 » / « 12 € » → 1250 (centimes), ou NaN. */
export function parseEuroToCents(text) {
  const s = String(text ?? '').trim().replace(/[€\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}

/** Centimes → texte éditable « 12,5 » */
export const centsToInput = (cents) => (cents / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false });

/* ---------- Toast ---------- */
const toastEl = document.getElementById('toast');
const toastText = document.getElementById('toast-text');
const toastBtn = document.getElementById('toast-action');
let toastTimer;
export function toast(message, { action, onAction, duration = 2600 } = {}) {
  toastText.textContent = message;
  toastBtn.hidden = !action;
  toastBtn.textContent = action || '';
  toastBtn.onclick = action ? () => { hideToast(); onAction?.(); } : null;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  if (duration > 0) toastTimer = setTimeout(hideToast, duration);
}
export function hideToast() { toastEl.classList.remove('show'); }

/* ---------- Confirmation (dialog natif) ---------- */
const dlg = document.getElementById('dlg-confirm');
export function confirmDialog({ title, text, ok = 'OK', danger = false }) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-text').textContent = text;
  const okBtn = document.getElementById('confirm-ok');
  okBtn.textContent = ok;
  okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
  dlg.returnValue = '';
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true });
    dlg.showModal();
  });
}

/* ---------- Navigation entre onglets (gérée par app.js) ---------- */
export function goToTab(name, focusId) {
  document.dispatchEvent(new CustomEvent('app:navigate', { detail: { name, focusId } }));
}

/* ---------- Téléchargement / partage de fichier ---------- */
export async function saveFile(content, name, type) {
  const file = new File([content], name, { type });
  // Sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers », AirDrop, mail…
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (err) {
      if (err.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/* ---------- Retour haptique ----------
   navigator.vibrate n'existe pas sur iPhone. Depuis iOS 18, Safari joue un petit
   « tic » haptique quand on bascule un <input type="checkbox" switch> : on en crée un
   invisible et on clique sur son <label> pendant le geste de l'utilisateur.
   Sur les versions plus anciennes il ne se passe rien : l'animation suffit. */
export function haptic(pattern = 12) {
  try {
    if (typeof navigator.vibrate === 'function' && navigator.vibrate(pattern)) return;
    const label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch { /* sans effet : l'animation prend le relais */ }
}
