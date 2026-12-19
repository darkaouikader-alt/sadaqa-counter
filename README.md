# Sadaqa Counter · صدقة

Web app pour iPhone, installable depuis Safari sur l'écran d'accueil, avec quatre onglets :

1. **Compteur** : un tap par gros mot, et chaque gros mot ajoute un montant réglable (1 € par défaut) à la sadaqa à donner.
2. **Prières** : les 5 prières du jour à cocher, un calendrier mensuel, des statistiques et des rappels.
3. **Rattrapage** : le compteur des prières à rattraper, pour chacune des 5 prières.
4. **Qibla** : une boussole qui indique la direction de la Kaaba.

L'app est 100 % gratuite et sans compte Apple. Elle fonctionne hors ligne, sans serveur, sans traceur et sans aucune ressource externe : les données restent sur le téléphone.

➡️ **Installation et mises à jour : voir [INSTALLATION.md](INSTALLATION.md).**

| Compteur | Prières | Rattrapage | Qibla |
|---|---|---|---|
| ![](docs/captures/1-compteur.png) | ![](docs/captures/2-prieres.png) | ![](docs/captures/4-rattrapage.png) | ![](docs/captures/3-qibla-alignee.png) |

## Fonctionnalités

**Compteur**
- Gros bouton doré animé, avec retour haptique sur iOS 18+ grâce à l'astuce `<input type="checkbox" switch>`.
- Montant dû, bouton **Annuler** (avec « Rétablir »), bouton **J'ai donné**, statistiques jour / semaine / mois et total donné.
- Historique horodaté : les 5 derniers éléments, puis **Afficher plus** / **Réduire**.
- Montant par gros mot réglable, export / import JSON et remise à zéro du compteur (le suivi des prières est conservé).

**Prières**
- Horaires calculés sur le téléphone à partir de ta position (méthodes UOIF 12°, France 15° et 18°, Ligue islamique mondiale, ISNA, Égypte, Umm al-Qura, Maroc, Algérie ; Asr standard ou hanafite). Ils sont vérifiés à la minute près contre la bibliothèque de référence `adhan`.
- **Horaires de ta mosquée** : un décalage en minutes ou une heure fixe par prière, pour coller à ce qu'affiche Mawaqit.
- Journée à cocher, avec la prière en cours mise en avant et la prochaine prière accompagnée de son compte à rebours.
- Date hégirienne (calendrier Umm al-Qura) et heure du lever du soleil (fin de Fajr).
- Calendrier mensuel coloré selon le nombre de prières faites. Toucher un jour passé permet de le corriger.
- Statistiques : taux sur 7 et 30 jours, série de jours complets, meilleure série, taux par prière et prière à renforcer. Seuls les jours à partir du début du suivi comptent, et les prières pas encore passées ne pénalisent pas.
- **Rappels** : export de 30 jours d'événements vers le Calendrier de l'iPhone (fichier `.ics` avec alerte réglable). Ce sont alors de vraies notifications iOS, même app fermée et hors ligne. Les exports suivants reprennent là où le précédent s'arrête, sans doublon. Un bandeau s'affiche aussi dans l'app à l'heure de la prière.

**Rattrapage**
- Un compteur par prière (Fajr, Dhuhr, Asr, Maghrib, Icha) : **✓ Rattrapée** retire une prière à rattraper, **+** en ajoute une, et toucher le nombre permet de le corriger.
- Ajout en une fois de jours, semaines, mois (30 jours) ou années (365 jours) manqués : le même nombre est ajouté aux 5 prières.
- Depuis le calendrier de l'onglet Prières, un jour passé peut envoyer ses prières non cochées vers les rattrapages.
- Total restant, total rattrapé, progression et planning du séjour (par exemple à La Mecque) : combien en rattraper par jour pour tout finir.
- Chaque action peut être annulée, et les derniers mouvements sont affichés.

**Qibla**
- Position GPS, ville choisie dans une liste intégrée (environ 110 villes, hors ligne) ou coordonnées saisies. Cette position sert aussi aux horaires de prière.
- Direction orthodromique vers la Kaaba, distance, et correction du nord magnétique par un modèle **WMM2025** local.
- Cadran lissé, halo à ±5°, gestion des refus, de la calibration (« fais un 8 ») et un mode démo.

**Rappel religieux** : un seul, sourcé. *« Une aumône ne diminue en rien les biens »* (Sahîh Muslim, n° 2588). Il se trouve dans `index.html` (bloc commenté) et se supprime facilement.

## Pourquoi pas de lien direct avec Mawaqit ?
Mawaqit ne propose pas d'API publique, et une web app hébergée sur GitHub Pages ne peut pas lire mawaqit.net : le navigateur le bloque (CORS). Il faudrait un serveur intermédiaire, ce qui va contre le principe « aucun backend ». L'app calcule donc les horaires elle-même, et tu ajustes chaque prière une fois pour coller à ta mosquée.

## Arborescence

```
index.html              coquille de l'app, 3 onglets, dialogues
styles.css              thème : toute la palette est en variables CSS dans :root
manifest.webmanifest    PWA
sw.js                   service worker hors ligne — CACHE_VERSION à incrémenter
js/app.js               onglets, stockage persistant, service worker
js/storage.js           état local, validation, export/import (schéma 2, compatible v1)
js/ui.js                toast, confirmation, format €, retour haptique, fichiers
js/counter.js           onglet Compteur
js/prayers.js           onglet Prières (interface)
js/prayer-times.js      fonctions pures : horaires, statistiques, export .ics
js/qada.js              onglet Rattrapage (interface)
js/qada-core.js         fonctions pures : prières à rattraper, planning
js/qibla.js             onglet Qibla (interface)
js/qibla-math.js        fonctions pures : direction, distance
js/geomag.js, wmm2025.js  déclinaison magnétique (WMM2025)
js/cities.js            villes intégrées + recherche
fonts/                  Amiri Bold (SIL OFL 1.1)
icons/                  icon.svg + PNG 180 / 192 / 512 / maskable
tools/make-icons.mjs    génère les PNG à partir du SVG
tools/e2e.mjs           test de bout en bout en émulation iPhone (Playwright)
tests/                  tests unitaires (Qibla, WMM, prières, rattrapage)
```

## Développement

Pour tester en local :

```bash
npx http-server -p 8080 -c-1 .
```

Tests unitaires (Node 20+, aucune dépendance) :

```bash
npm test
```

Test de bout en bout (optionnel) :

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
node tools/e2e.mjs
```

**Après toute modification publiée : incrémente `CACHE_VERSION` dans `sw.js`.**

## Limites connues
- Les horaires calculés peuvent différer de quelques minutes de ceux de ta mosquée : utilise les ajustements.
- Si tu changes de méthode ou d'ajustements, les événements déjà exportés dans le Calendrier gardent les anciennes heures. Supprime-les, puis touche « Recommencer à partir d'aujourd'hui ».
- La date hégirienne suit le calendrier Umm al-Qura, et peut différer d'un jour de l'observation locale de la lune.
- Le retour haptique, la boussole et l'import dans le Calendrier n'ont été testés qu'en émulation : fais un essai sur ton iPhone.

## Licences
- Code : à toi.
- Police Amiri : SIL Open Font License 1.1 (`fonts/OFL.txt`).
- Coefficients WMM : NOAA NCEI / British Geological Survey, domaine public.
