// Onglet Qibla : position, capteurs d'orientation, boussole animée, mode démo.

import { store } from './storage.js';
import { haptic } from './ui.js';
import {
  qiblaBearing, distanceKm, directionText, angleDiff, normalize360, parseDecimal, isValidCoords,
} from './qibla-math.js';
import { magneticDeclination } from './geomag.js';
import { CITIES, searchCities } from './cities.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const ALIGN_TOLERANCE = 5;      // ± degrés pour considérer qu'on est aligné
const SMOOTHING = 0.2;          // lissage exponentiel des mesures (0 = figé, 1 = brut)
const DISPLAY_EASING = 0.18;    // inertie de l'animation du cadran
const SENSOR_TIMEOUT = 4000;    // ms sans mesure → capteur indisponible
const DEMO_LOCATION = { lat: 48.8566, lon: 2.3522, label: 'Paris (démo)', source: 'demo' };

const q = {
  visible: false,
  sensorWanted: false,     // l'utilisateur a activé la boussole
  listening: false,
  source: null,            // 'ios' | 'absolute' | 'relative'
  lastEventAt: 0,
  sx: 0, cy: 1,            // vecteur lissé (sin, cos) du cap vrai
  hasHeading: false,
  magHeading: null,        // dernier cap magnétique brut (°)
  accuracy: null,          // précision iOS (°), -1 = non calibré
  display: 0,              // angle affiché (non borné, pour éviter les tours complets)
  aligned: false,
  demo: false,
  demoHeading: 0,
  raf: 0,
  timeoutId: 0,
  notices: new Map(),
  decl: null,              // { declination, inRange, uncertainty, ... }
};

/* ====================== Position ====================== */
function location() {
  return store.state.location || (q.demo ? DEMO_LOCATION : null);
}

function setLocation(loc) {
  store.update((s) => { s.location = { ...loc, t: Date.now() }; });
  clearNotice('geo');
  updateLocationInfo();
}

function nearestCity(lat, lon) {
  let best = null;
  for (const c of CITIES) {
    const d = distanceKm(lat, lon, c[2], c[3]);
    if (!best || d < best.d) best = { c, d };
  }
  return best && best.d < 25 ? best.c[0] : null;
}

function locate() {
  if (!window.isSecureContext) {
    setNotice('geo', 'error', '🔒', '<strong>HTTPS requis.</strong> La géolocalisation ne fonctionne que sur une adresse https:// (GitHub Pages). Choisis ta ville ci-dessous.');
    return;
  }
  if (!navigator.geolocation) {
    setNotice('geo', 'error', '📍', '<strong>Géolocalisation indisponible.</strong> Choisis ta ville ou saisis tes coordonnées.');
    return;
  }
  const btn = $('q-locate');
  btn.disabled = true;
  btn.lastChild.textContent = ' Localisation…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      btn.disabled = false;
      btn.lastChild.textContent = ' Me localiser (GPS)';
      const { latitude: lat, longitude: lon, accuracy } = pos.coords;
      const near = nearestCity(lat, lon);
      const acc = accuracy ? ` (±${accuracy < 1000 ? Math.round(accuracy) + ' m' : (accuracy / 1000).toFixed(1) + ' km'})` : '';
      setLocation({ lat, lon, label: near ? `GPS, près de ${near}` : `Position GPS${acc}`, source: 'gps' });
    },
    (err) => {
      btn.disabled = false;
      btn.lastChild.textContent = ' Me localiser (GPS)';
      const msg = {
        1: '<strong>Position refusée.</strong> Choisis ta ville ou saisis tes coordonnées ci-dessous. Pour réautoriser : Réglages → Confidentialité → Service de localisation → Sites web Safari.',
        2: '<strong>Position introuvable.</strong> Vérifie que la localisation est activée, ou choisis ta ville.',
        3: '<strong>Délai dépassé.</strong> Réessaie à l’extérieur, ou choisis ta ville.',
      }[err.code] || '<strong>Erreur de localisation.</strong> Choisis ta ville.';
      setNotice('geo', 'error', '📍', msg);
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10 * 60 * 1000 },
  );
}

function updateLocationInfo() {
  const loc = location();
  const angleEl = $('q-angle');
  const meta = $('q-meta');
  const marker = $('kaaba-marker');
  if (!loc) {
    angleEl.textContent = '—';
    meta.textContent = 'Position inconnue : localise-toi ou choisis une ville.';
    marker.setAttribute('visibility', 'hidden');
    q.decl = null;
    updateDetails();
    updateGuidance(0);
    return;
  }
  const bearing = qiblaBearing(loc.lat, loc.lon);
  q.decl = magneticDeclination(loc.lat, loc.lon);
  if (!q.decl.inRange) {
    setNotice('wmm', 'info', 'ℹ️', `Le modèle magnétique ${q.decl.model} n'est valable que jusqu'en 2030 : la correction devient approximative (±${q.decl.uncertainty}° ou plus). Mets l'app à jour quand le WMM2030 sera publié.`);
  } else clearNotice('wmm');

  if (Number.isNaN(bearing)) {
    angleEl.textContent = 'Tu es à la Kaaba';
    meta.textContent = loc.label || '';
    marker.setAttribute('visibility', 'hidden');
  } else {
    angleEl.innerHTML = `${bearing.toFixed(1).replace('.', ',')}° <small>${directionText(bearing)}</small>`;
    const km = Math.round(distanceKm(loc.lat, loc.lon)).toLocaleString('fr-FR');
    meta.innerHTML = '';
    meta.append(`${loc.label || 'Position'} · La Mecque à `);
    const strong = document.createElement('strong');
    strong.textContent = `${km} km`;
    meta.append(strong);
    marker.setAttribute('visibility', 'visible');
    marker.setAttribute('transform', `rotate(${bearing})`);
  }
  updateDetails();
  updateGuidance(normalize360(q.display));
}

/* ====================== Capteurs ====================== */
function startCompass() {
  // iOS 13+ : la demande DOIT partir directement du geste (tap), avant tout « await ».
  const needsPermission = typeof DeviceOrientationEvent !== 'undefined'
    && typeof DeviceOrientationEvent.requestPermission === 'function';
  const permission = needsPermission ? DeviceOrientationEvent.requestPermission() : Promise.resolve('granted');

  q.sensorWanted = true;
  clearNotice('motion');
  $('q-start').disabled = true;

  permission
    .then((state) => {
      if (state !== 'granted') throw Object.assign(new Error('denied'), { denied: true });
      attachSensors();
      if (!store.state.location) locate();
    })
    .catch((err) => {
      q.sensorWanted = false;
      $('q-start').disabled = false;
      setNotice('motion', 'error', '🧭', err.denied || err.name === 'NotAllowedError'
        ? '<strong>Accès aux capteurs refusé.</strong> Ferme complètement l’app puis rouvre-la et touche à nouveau « Activer la boussole ». Si rien ne s’affiche : Réglages → Apps → Safari → Avancé → Données de sites web → supprime github.io, puis réessaie. Tu peux toujours utiliser l’angle affiché avec une autre boussole.'
        : `<strong>Impossible d’activer la boussole.</strong> ${err.message || ''}`);
      if (!store.state.location) locate();
    });
}

function attachSensors() {
  detachSensors(); // repart de zéro (utile après « Réessayer »)
  q.listening = true;
  q.lastEventAt = 0;
  if ('ondeviceorientationabsolute' in window) {
    window.addEventListener('deviceorientationabsolute', onAbsolute);
  }
  window.addEventListener('deviceorientation', onOrientation);
  clearTimeout(q.timeoutId);
  q.timeoutId = setTimeout(checkSensorAlive, SENSOR_TIMEOUT);
  updateStartButton();
}

function detachSensors() {
  if (!q.listening) return;
  q.listening = false;
  window.removeEventListener('deviceorientationabsolute', onAbsolute);
  window.removeEventListener('deviceorientation', onOrientation);
  clearTimeout(q.timeoutId);
}

function checkSensorAlive() {
  if (!q.listening || q.demo) return;
  if (!q.lastEventAt) {
    setNotice('sensor', 'error', '📵', '<strong>Capteur de boussole indisponible</strong> sur cet appareil ou ce navigateur. Utilise l’angle affiché, ou active le mode démo pour essayer.');
    $('q-start').disabled = false;
    updateStartButton();
  }
}

function screenAngle() {
  const a = screen.orientation?.angle ?? window.orientation ?? 0;
  return Number(a) || 0;
}

function onOrientation(e) {
  if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
    // iOS : cap magnétique, 0° = nord, sens horaire. Précision en degrés (−1 = non calibré).
    q.source = 'ios';
    q.accuracy = typeof e.webkitCompassAccuracy === 'number' ? e.webkitCompassAccuracy : null;
    pushHeading(e.webkitCompassHeading);
  } else if (e.absolute && e.alpha != null && q.source !== 'absolute') {
    q.source = 'absolute';
    pushHeading(360 - e.alpha);
  }
}

function onAbsolute(e) {
  if (e.alpha == null) return;
  q.source = 'absolute';
  q.accuracy = null;
  // alpha : rotation antihoraire depuis le nord ; on la convertit en cap horaire.
  pushHeading(360 - e.alpha);
}

function pushHeading(magnetic) {
  q.lastEventAt = performance.now();
  clearNotice('sensor');
  q.magHeading = normalize360(magnetic + screenAngle());
  if (q.demo) return;
  const decl = q.decl ? q.decl.declination : 0;
  setTrueHeading(normalize360(q.magHeading + decl));
  updateCalibration();
}

function setTrueHeading(h, instant = false) {
  const rad = (h * Math.PI) / 180;
  if (!q.hasHeading || instant) {
    q.sx = Math.sin(rad); q.cy = Math.cos(rad);
    if (!q.hasHeading) q.display = h;
    q.hasHeading = true;
  } else {
    // Lissage sur le cercle (pas de saut entre 359° et 0°)
    q.sx += (Math.sin(rad) - q.sx) * SMOOTHING;
    q.cy += (Math.cos(rad) - q.cy) * SMOOTHING;
  }
  $('compass').classList.remove('inactive');
  ensureLoop();
}

const smoothedHeading = () => normalize360((Math.atan2(q.sx, q.cy) * 180) / Math.PI);

function updateCalibration() {
  if (q.source !== 'ios' || q.accuracy == null) { clearNotice('calib'); return; }
  const bad = q.accuracy < 0 || q.accuracy > 30;
  const good = q.accuracy >= 0 && q.accuracy <= 20;
  if (bad && !q.notices.has('calib')) {
    setNotice('calib', 'info', `<svg class="figure8" viewBox="0 0 64 36" aria-hidden="true"><path d="M32 18 C 44 2, 62 6, 62 18 C 62 30, 44 34, 32 18 C 20 2, 2 6, 2 18 C 2 30, 20 34, 32 18" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/><circle class="dot" r="4" fill="currentColor"/></svg>`,
      '<strong>Calibration nécessaire.</strong> Fais un 8 avec ton téléphone dans l’air, plusieurs fois, loin des objets métalliques.');
  } else if (good) clearNotice('calib');
}

/* ====================== Animation ====================== */
function ensureLoop() {
  if (!q.raf && q.visible && !document.hidden) q.raf = requestAnimationFrame(frame);
}

let lastTextUpdate = 0;
function frame(ts) {
  q.raf = 0;
  if (!q.visible || document.hidden) return;
  const target = q.demo ? q.demoHeading : smoothedHeading();
  const diff = angleDiff(target, normalize360(q.display));
  q.display += Math.abs(diff) < 0.05 ? diff : diff * DISPLAY_EASING;
  $('dial').setAttribute('transform', `rotate(${(-q.display).toFixed(2)})`);

  if (ts - lastTextUpdate > 120) {
    lastTextUpdate = ts;
    updateGuidance(normalize360(q.display));
    updateDetails();
  }
  if (q.hasHeading || q.demo) q.raf = requestAnimationFrame(frame);
}

function updateGuidance(heading) {
  const g = $('q-guidance');
  const compass = $('compass');
  const loc = location();
  const active = q.demo || (q.hasHeading && q.listening);
  if (!loc) {
    setAligned(false);
    g.className = 'guidance';
    g.textContent = 'Indique ta position pour calculer la Qibla.';
    return;
  }
  if (!active) {
    setAligned(false);
    g.className = 'guidance';
    g.innerHTML = 'Active la boussole pour commencer.<span class="sub">Le cadran est orienté nord en haut en attendant.</span>';
    compass.classList.add('inactive');
    return;
  }
  const qibla = qiblaBearing(loc.lat, loc.lon);
  if (Number.isNaN(qibla)) { g.textContent = ''; return; }
  const d = angleDiff(qibla, heading);
  const aligned = Math.abs(d) <= ALIGN_TOLERANCE;
  setAligned(aligned);
  if (aligned) {
    g.className = 'guidance ok';
    g.innerHTML = 'Tu es face à la Qibla ✓<span class="sub">À ±5° près</span>';
  } else {
    g.className = 'guidance';
    const deg = Math.round(Math.abs(d));
    g.innerHTML = `Tourne-toi de ${deg}° vers la ${d > 0 ? 'droite ↻' : 'gauche ↺'}<span class="sub">Aligne le cube doré avec le repère en haut</span>`;
  }
}

function setAligned(on) {
  if (on === q.aligned) return;
  q.aligned = on;
  $('compass').classList.toggle('aligned', on);
  if (on) haptic(30);
}

function fmtDeg(v, digits = 1) { return `${v.toFixed(digits).replace('.', ',')}°`; }

function updateDetails() {
  const heading = q.demo ? q.demoHeading : (q.hasHeading ? smoothedHeading() : null);
  $('d-heading').textContent = heading == null ? '—'
    : `${Math.round(heading)}° vrai${q.magHeading != null && !q.demo ? ` (${Math.round(q.magHeading)}° magn.)` : ''}`;

  if (q.decl) {
    const d = q.decl.declination;
    $('d-decl').textContent = `${fmtDeg(Math.abs(d))} ${d >= 0 ? 'Est' : 'Ouest'} (${q.decl.model})`;
  } else $('d-decl').textContent = '—';

  let acc = null;
  if (q.demo) $('d-acc').textContent = 'simulation';
  else if (q.source === 'ios' && q.accuracy != null) {
    acc = q.accuracy;
    $('d-acc').textContent = acc < 0 ? 'non calibré' : `±${Math.round(acc)}°`;
  } else if (q.source === 'absolute') $('d-acc').textContent = 'non communiquée';
  else $('d-acc').textContent = '—';

  // Marge : incertitude du modèle magnétique + précision annoncée par le capteur
  if (!q.decl) $('d-err').textContent = '—';
  else if (q.demo) $('d-err').textContent = `±${fmtDeg(q.decl.uncertainty)} (modèle)`;
  else if (acc != null && acc >= 0) $('d-err').textContent = `≈ ±${Math.round(acc + q.decl.uncertainty)}°`;
  else $('d-err').textContent = `±${fmtDeg(q.decl.uncertainty)} + capteur`;

  $('d-src').textContent = q.demo ? 'Mode démo'
    : q.source === 'ios' ? 'Boussole iOS (webkitCompassHeading)'
    : q.source === 'absolute' ? 'Orientation absolue'
    : q.listening ? 'En attente du capteur…' : 'Boussole inactive';
}

/* ====================== Avertissements ====================== */
function setNotice(key, kind, icon, html) {
  q.notices.set(key, { kind, icon, html });
  renderNotices();
}
function clearNotice(key) {
  if (q.notices.delete(key)) renderNotices();
}
function renderNotices() {
  const box = $('q-notices');
  box.replaceChildren(...[...q.notices.values()].map(({ kind, icon, html }) => {
    const div = document.createElement('div');
    div.className = `notice ${kind === 'error' ? 'error' : ''}`;
    div.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    div.innerHTML = `<span class="icon">${icon}</span><p>${html}</p>`;
    return div;
  }));
}

/* ====================== Cadran ====================== */
function buildDial() {
  const ticks = $('ticks');
  for (let d = 0; d < 360; d += 5) {
    const major = d % 30 === 0;
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', '0'); line.setAttribute('x2', '0');
    line.setAttribute('y1', '-146'); line.setAttribute('y2', major ? '-132' : '-139');
    line.setAttribute('stroke', major ? '#E6C76A' : 'rgba(247,241,225,.45)');
    line.setAttribute('stroke-width', major ? '2' : '1');
    line.setAttribute('transform', `rotate(${d})`);
    ticks.appendChild(line);
  }
  const labels = $('dial-labels');
  const add = (d, text, size, fill, r) => {
    const t = document.createElementNS(SVG_NS, 'text');
    t.setAttribute('transform', `rotate(${d}) translate(0 ${-r})`);
    t.setAttribute('font-size', size);
    t.setAttribute('fill', fill);
    t.textContent = text;
    labels.appendChild(t);
  };
  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'O' };
  for (let d = 0; d < 360; d += 30) {
    if (cardinals[d]) add(d, cardinals[d], 22, d === 0 ? '#E6C76A' : '#F7F1E1', 114);
    else add(d, String(d), 11, 'rgba(247,241,225,.6)', 118);
  }
  for (const d of [45, 135, 225, 315]) add(d, ['NE', 'SE', 'SO', 'NO'][(d - 45) / 90], 10, 'rgba(230,199,106,.7)', 116);
}

/* ====================== Recherche de ville / coordonnées ====================== */
function setupLocationForm() {
  const input = $('city-input');
  const results = $('city-results');
  const renderResults = () => {
    const list = searchCities(input.value);
    results.replaceChildren(...list.map((c) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span></span><span></span>';
      b.children[0].textContent = c[0];
      b.children[1].textContent = c[1];
      b.addEventListener('click', () => {
        setLocation({ lat: c[2], lon: c[3], label: c[0], source: 'city' });
        input.value = '';
        results.replaceChildren();
        input.blur();
        $('q-angle').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      li.appendChild(b);
      return li;
    }));
    if (input.value.trim() && !list.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Ville absente de la liste : saisis ses coordonnées ci-dessous.';
      results.appendChild(li);
    }
  };
  input.addEventListener('input', renderResults);

  $('coords-btn').addEventListener('click', () => {
    const lat = parseDecimal($('lat-input').value);
    const lon = parseDecimal($('lon-input').value);
    if (!isValidCoords(lat, lon)) {
      setNotice('geo', 'error', '⚠️', '<strong>Coordonnées invalides.</strong> Latitude entre −90 et 90, longitude entre −180 et 180.');
      return;
    }
    const near = nearestCity(lat, lon);
    setLocation({ lat, lon, label: near ? `Près de ${near}` : `${lat.toFixed(3)}, ${lon.toFixed(3)}`, source: 'manual' });
    $('q-angle').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function updateStartButton() {
  const b = $('q-start');
  if (q.listening && !q.notices.has('sensor')) {
    b.disabled = true;
    b.lastChild.textContent = ' Boussole active';
  } else {
    b.disabled = false;
    b.lastChild.textContent = q.notices.has('sensor') ? ' Réessayer' : ' Activer la boussole';
  }
}

/* ====================== Initialisation ====================== */
export function initQibla() {
  buildDial();
  setupLocationForm();
  $('q-start').addEventListener('click', startCompass);
  $('q-locate').addEventListener('click', locate);

  const toggle = $('demo-toggle');
  const slider = $('demo-slider');
  toggle.addEventListener('change', () => {
    q.demo = toggle.checked;
    $('demo-controls').hidden = !q.demo;
    if (q.demo) {
      q.demoHeading = Number(slider.value);
      clearNotice('sensor');
      $('compass').classList.remove('inactive');
    } else if (!q.hasHeading) {
      $('compass').classList.add('inactive');
    }
    updateLocationInfo();
    ensureLoop();
    if (!q.demo && !q.hasHeading) { q.display = 0; frame(performance.now()); }
  });
  slider.addEventListener('input', () => {
    q.demoHeading = Number(slider.value);
    $('demo-value').textContent = `Cap simulé : ${slider.value}° (${directionText(q.demoHeading)})`;
    ensureLoop();
  });

  store.subscribe(() => updateLocationInfo());
  updateLocationInfo();
  updateGuidance(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    ensureLoop();
  });

  return {
    onShow() {
      q.visible = true;
      if (q.sensorWanted) attachSensors(); // permission déjà accordée pendant cette session
      ensureLoop();
      updateGuidance(normalize360(q.display));
    },
    onHide() {
      q.visible = false;
      detachSensors(); // économise la batterie quand l'onglet n'est pas affiché
      cancelAnimationFrame(q.raf);
      q.raf = 0;
    },
  };
}
