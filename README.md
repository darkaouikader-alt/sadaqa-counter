# Sadaqa Counter · صدقة

Web app pour iPhone, installable depuis Safari sur l'écran d'accueil, avec deux onglets :

1. **Compteur** : un tap par gros mot, et chaque gros mot ajoute un montant réglable (1 € par défaut) à la sadaqa à donner.
2. **Qibla** : une boussole qui indique la direction de la Kaaba.

L'app est 100 % gratuite et sans compte Apple. Elle fonctionne hors ligne, sans serveur, sans traceur et sans aucune ressource externe : les données restent sur le téléphone.

➡️ **Installation : voir [INSTALLATION.md](INSTALLATION.md).**

| Compteur | Qibla (alignée) | Calibration | Mode démo |
|---|---|---|---|
| ![](docs/captures/1-compteur.png) | ![](docs/captures/2-qibla-alignee.png) | ![](docs/captures/3-qibla-calibration.png) | ![](docs/captures/4-qibla-demo-jakarta.png) |

## Fonctionnalités

**Compteur**
- Gros bouton doré avec animation (anneau, « +1 € » flottant, rotation de l'étoile) et retour haptique sur iOS 18+ grâce à l'astuce `<input type="checkbox" switch>` (sans effet sur les versions plus anciennes).
- Montant dû, gros mots en attente, bouton **Annuler** (avec « Rétablir »), bouton **J'ai donné** (un montant supérieur au dû est compté comme don d'avance).
- Statistiques jour / semaine (du lundi au dimanche) / mois, total donné, historique horodaté groupé par jour. Un don saisi par erreur peut être supprimé.
- Montant par gros mot réglable. Chaque tap garde le tarif en vigueur au moment du tap.
- Export / import d'une sauvegarde JSON (feuille de partage iOS → « Enregistrer dans Fichiers »), et remise à zéro avec confirmation.
- `localStorage` + `navigator.storage.persist()`. Les montants sont stockés en centimes, en nombres entiers.

**Qibla**
- Position GPS, ou ville choisie dans une liste intégrée (environ 110 villes, hors ligne), ou coordonnées saisies.
- Direction orthodromique vers la Kaaba (21,4225° N, 39,8262° E) : angle, direction en toutes lettres, distance.
- iOS : `DeviceOrientationEvent.requestPermission()` au tap, puis `webkitCompassHeading`. Autres navigateurs : `deviceorientationabsolute`.
- **Correction du nord magnétique** par une implémentation locale du **WMM2025** (`js/geomag.js`, coefficients NOAA/BGS du domaine public). Résultats identiques à 0,0001° près à une implémentation de référence. La marge d'erreur estimée (modèle + précision du capteur) est affichée.
- Cadran lissé (moyenne sur le cercle, sans saut entre 359° et 0°), repère Kaaba doré, halo et vibration quand on est aligné à ±5°.
- Gestion des cas : permission refusée, capteur absent, calibration (« fais un 8 »), HTTPS manquant, modèle magnétique expiré.
- Mode démo avec un curseur de direction, pour tester sur ordinateur.

**Rappel religieux** : un seul, sourcé. *« Une aumône ne diminue en rien les biens »* (Sahîh Muslim, n° 2588). Il se trouve dans `index.html` (bloc commenté `Rappel sourcé`) et se supprime facilement.

## Arborescence

```
index.html              coquille de l'app, onglets, dialogues
styles.css              thème : toute la palette est en variables CSS dans :root
manifest.webmanifest    PWA (display: standalone, couleurs, icônes)
sw.js                   service worker hors ligne — CACHE_VERSION à incrémenter
js/app.js               onglets, stockage persistant, enregistrement du service worker
js/storage.js           état local, validation, export/import
js/counter.js           onglet Compteur
js/ui.js                toast, confirmation, format €, retour haptique
js/qibla.js             onglet Qibla (capteurs, boussole, position, démo)
js/qibla-math.js        fonctions pures : relèvement, distance, direction en texte
js/geomag.js            modèle magnétique WMM (déclinaison)
js/wmm2025.js           coefficients WMM2025 (valides 2025–2030)
js/cities.js            villes intégrées + recherche sans accents
fonts/                  Amiri Bold (licence SIL OFL 1.1, voir fonts/OFL.txt)
icons/                  icon.svg (source) + PNG 180 / 192 / 512 / 512 maskable
tools/make-icons.mjs    génère les PNG à partir du SVG
tools/e2e.mjs           test de bout en bout en émulation iPhone (Playwright)
tests/qibla.test.mjs    tests unitaires Qibla + WMM (Paris, Londres, New York, Jakarta)
```

Aucun framework ni étape de build : les fichiers sont publiés tels quels.

## Développement

Pour tester en local, sur l'ordinateur (un serveur est nécessaire, car les modules ES ne marchent pas en `file://`) :

```bash
npx http-server -p 8080 -c-1 .
```

Puis ouvre <http://localhost:8080>. `localhost` est considéré comme sécurisé : le service worker fonctionne. Utilise le **mode démo** de l'onglet Qibla.

Tests unitaires (Node 20+, aucune dépendance) :

```bash
npm test
```

Test de bout en bout et captures (optionnel) :

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
node tools/e2e.mjs
```

Régénérer les icônes après avoir modifié `icons/icon.svg` :

```bash
node tools/make-icons.mjs
```

**Après toute modification publiée : incrémente `CACHE_VERSION` dans `sw.js`.**

## Précision et limites

- La Qibla est calculée sur une sphère. L'écart avec un calcul sur l'ellipsoïde reste inférieur à 0,2°, très en dessous de la précision d'une boussole de téléphone (souvent ±5 à ±15°).
- Le WMM2025 est valable jusqu'à fin 2029. Après, l'app le signale et la marge d'erreur augmente. Il suffira de remplacer `js/wmm2025.js` par les coefficients WMM2030.
- Sur Android, l'orientation absolue est elle aussi supposée magnétique et reçoit la même correction.
- Le retour haptique et la boussole n'ont été testés qu'en émulation (Chromium, profil iPhone 13). Fais un essai sur ton iPhone.

## Licences

- Code : à toi.
- Police Amiri : SIL Open Font License 1.1 (`fonts/OFL.txt`).
- Coefficients WMM : NOAA NCEI / British Geological Survey, domaine public.
