# Installation pas à pas (débutant)

Durée : 15 minutes environ. Tout est gratuit : un compte GitHub suffit. Pas besoin de compte développeur Apple, et l'app n'expire jamais.

> **Pourquoi GitHub Pages ?** La boussole et la géolocalisation ne marchent que sur une adresse **https://**. GitHub Pages fournit cette adresse gratuitement.

---

## 1. Mettre les fichiers sur GitHub (sur ordinateur)

1. Décompresse `sadaqa-counter.zip`. **Ouvre** le dossier obtenu : tu dois voir `index.html`, `sw.js`, `styles.css` et les dossiers `js`, `icons`, `fonts`…
2. Sur <https://github.com>, clique sur **+** (en haut à droite), puis **New repository**.
3. Remplis le formulaire :
   - **Repository name** : `sadaqa-counter`
   - Choisis **Public** (obligatoire pour GitHub Pages gratuit). Ton historique n'y est pas : il reste sur ton téléphone.
4. Clique sur **Create repository**, puis sur le lien **uploading an existing file**.
5. Dans le dossier où tu vois `index.html`, sélectionne **tout** (Ctrl+A ou Cmd+A) et glisse la sélection dans la page GitHub. Glisse le *contenu*, pas le dossier lui-même.
6. Clique sur **Commit changes**.
7. Vérifie que la page du dépôt affiche directement `index.html` dans la liste.

## 2. Activer GitHub Pages

1. Dans le dépôt, ouvre **Settings → Pages**.
2. Règle les options :
   - **Source** : **Deploy from a branch**
   - **Branch** : `main`, dossier `/ (root)`
3. Clique sur **Save**.
4. Attends 2 minutes et recharge la page. En haut apparaît **« Your site is live at »** avec l'adresse `https://TON-NOM.github.io/sadaqa-counter/`.
5. Clique sur **Visit site** : l'app doit s'afficher.

> Si tu vois « 404 » ou « Site not found » : le dépôt est privé, Pages n'est pas activé, ou `index.html` est dans un sous-dossier. Reprends les étapes 1 et 2.

## 3. Installer l'app sur l'iPhone

1. Ouvre **Safari** (pas Chrome) et va à l'adresse de ton site.
2. Touche **Partager** (carré avec une flèche). Sur iOS 26, touche d'abord **⋯**, puis **Partager**.
3. Touche **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvre ensuite toujours l'app **depuis l'icône verte et dorée**. Les données de Safari et celles de l'app sont séparées.

## 4. Autoriser la position et la boussole

Dans l'onglet **Qibla**, touche **Activer la boussole**, puis **Autoriser** pour « Mouvement et orientation » et **Autoriser** pour la position. Cette position sert aussi au calcul des horaires de prière.

**Si tu as refusé par erreur :**
- **Position** : *Réglages → Confidentialité et sécurité → Service de localisation → Sites web Safari → Lorsque l'app est active*. Sinon, choisis simplement ta ville dans l'onglet Qibla.
- **Mouvement** : ferme complètement l'app, rouvre-la et touche à nouveau **Activer la boussole**.
- **« Calibration nécessaire »** : fais plusieurs grands 8 avec le téléphone, loin des objets métalliques.

## 5. Régler les horaires de ta mosquée (onglet Prières)

1. En bas de l'onglet Prières, dans **Horaires de ma mosquée**, choisis la **méthode de calcul**. Pour la France, c'est souvent **UOIF (12°)** ; sinon, essaie **France 15°** ou **18°**.
2. Colle le lien Mawaqit de ta mosquée dans **Ma mosquée**, puis touche **Ouvrir ma mosquée sur Mawaqit**.
3. Compare avec les heures de l'app et ajuste chaque prière :
   - avec **− / +**, minute par minute ;
   - ou avec une **heure fixe**, si ta mosquée fixe par exemple Dhuhr à 13:30.

## 6. Activer les rappels (Calendrier de l'iPhone)

Une web app ne peut pas programmer elle-même une notification à heure fixe. L'app crée donc des **événements de calendrier** avec alerte : ce sont de vraies notifications iOS, même app fermée et hors ligne.

1. Dans l'onglet Prières, section **Rappels**, choisis quand être alerté (par exemple « 10 min avant »).
2. Touche **Ajouter 30 jours de rappels au Calendrier**.
3. iOS ouvre le fichier `prieres-….ics`. Touche **Ajouter tout**, puis choisis un calendrier. Le mieux est d'en créer un nommé « Prières », pour pouvoir le supprimer facilement.
   - Si le fichier part dans **Téléchargements** : ouvre l'app **Fichiers**, touche le fichier `.ics`, puis **Ajouter tout**.
4. Reviens une fois par mois : l'app indique jusqu'à quelle date tes rappels sont couverts, et le prochain export reprend le lendemain, sans doublon.
5. Si tu changes de méthode ou d'ajustements, supprime le calendrier « Prières » (*Calendrier → Calendriers → (i) → Supprimer le calendrier*). Touche ensuite **Recommencer à partir d'aujourd'hui** et exporte à nouveau.

## 7. Mettre l'app à jour après une modification

1. Remplace les fichiers sur GitHub : dans le dépôt, **Add file → Upload files**, puis glisse **tout le contenu** du nouveau dossier, exactement comme à l'étape 1.5. Les fichiers existants sont remplacés.
2. Clique sur **Commit changes**, puis attends 2 minutes.
3. Vérifie sur GitHub que `sw.js` contient bien la nouvelle version (ligne 5, par exemple `'v4'`).
4. Sur l'iPhone, ouvre l'app avec Internet, ferme-la complètement, puis rouvre-la. Touche **Recharger** si le message « Nouvelle version installée » apparaît.
5. En bas de l'onglet Compteur, la ligne **« Version de l'app »** doit afficher la nouvelle version.

Tes données (gros mots, dons, prières) ne sont **pas** effacées par une mise à jour.

**Si tu modifies toi-même le code :** incrémente `CACHE_VERSION` dans `sw.js` (`'v4'` → `'v5'`…). Sinon, l'iPhone garde l'ancienne version en cache.

## 8. Sauvegarder son historique

- **Exporter** : onglet Compteur → *Réglages & sauvegarde* → **Exporter une sauvegarde**, puis choisis **Enregistrer dans Fichiers**. La sauvegarde contient aussi les prières cochées et les réglages de mosquée.
- **Importer** : **Importer une sauvegarde**, puis choisis le fichier `.json`. Les anciennes sauvegardes, sans prières, restent importables.
- Supprimer l'icône de l'écran d'accueil **efface les données** : exporte une sauvegarde avant.
