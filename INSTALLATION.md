# Installation pas à pas (débutant)

Durée : 15 minutes environ. Tout est gratuit : un compte GitHub suffit. Pas besoin de compte développeur Apple, et l'app n'expire jamais.

> **Pourquoi GitHub Pages ?** La boussole et la géolocalisation ne marchent que sur une adresse **https://**. GitHub Pages fournit cette adresse gratuitement.

---

## 1. Créer un compte GitHub

1. Va sur <https://github.com/signup> et crée un compte gratuit.
2. Choisis bien ton **nom d'utilisateur** : il apparaîtra dans l'adresse de l'app (`https://NOM-UTILISATEUR.github.io/...`).

## 2. Créer le dépôt et y mettre les fichiers

La méthode la plus simple se fait depuis un ordinateur, dans le navigateur :

1. Connecté à GitHub, clique sur **+** (en haut à droite), puis **New repository**.
2. **Repository name** : `sadaqa-counter` (ou un autre nom, sans espace).
3. Choisis **Public**. GitHub Pages gratuit exige un dépôt public. Ton historique, lui, n'y est **pas** : il reste uniquement sur ton téléphone.
4. Clique sur **Create repository**.
5. Sur la page du dépôt vide, clique sur le lien **uploading an existing file**.
6. Glisse-dépose **tout le contenu** du dossier `sadaqa-counter` : `index.html`, `styles.css`, `sw.js`, `manifest.webmanifest`, `.nojekyll`, et les dossiers `js/`, `icons/`, `fonts/`, etc.
   - Glisse le *contenu* du dossier, pas le dossier lui-même : `index.html` doit être à la racine du dépôt.
   - Le fichier `.nojekyll` est caché sur Mac. Dans le Finder, appuie sur `Cmd + Maj + .` pour l'afficher. S'il manque, l'app fonctionne quand même.
   - Le dossier `node_modules` n'est pas nécessaire : ne l'envoie pas.
7. En bas, clique sur **Commit changes**.

*Variante si tu connais Git :*

```bash
git remote add origin https://github.com/NOM-UTILISATEUR/sadaqa-counter.git
```

```bash
git push -u origin main
```

## 3. Activer GitHub Pages

1. Dans le dépôt, ouvre **Settings** → **Pages** (menu de gauche).
2. Dans **Build and deployment** → **Source**, choisis **Deploy from a branch**.
3. **Branch** : `main`, dossier `/ (root)`, puis **Save**.
4. Attends 1 à 2 minutes et recharge la page. L'adresse s'affiche alors :
   `https://NOM-UTILISATEUR.github.io/sadaqa-counter/`
5. Ouvre-la sur ordinateur pour vérifier que l'app s'affiche.

## 4. Installer l'app sur l'iPhone

1. Sur l'iPhone, ouvre **Safari**. Il faut Safari : depuis Chrome, l'ajout fonctionne moins bien.
2. Tape l'adresse `https://NOM-UTILISATEUR.github.io/sadaqa-counter/`.
3. Touche le bouton **Partager** (carré avec une flèche vers le haut).
4. Fais défiler et touche **Sur l'écran d'accueil**. Sur iOS 26, touche d'abord **⋯**, puis **Partager**, puis **Sur l'écran d'accueil**.
5. Laisse **Ouvrir comme app web** activé, garde ou modifie le nom (« Sadaqa »), puis touche **Ajouter**.
6. L'icône verte et dorée apparaît sur l'écran d'accueil. Ouvre l'app **depuis cette icône** à partir de maintenant.

> ⚠️ Les données de l'app installée sont **séparées** de celles de Safari. Utilise toujours l'icône, et fais tes sauvegardes depuis l'app.

Une fois ouverte une première fois avec Internet, l'app fonctionne **hors ligne**.

## 5. Autoriser la position et les capteurs de mouvement

Dans l'onglet **Qibla** :

1. Touche **Activer la boussole**.
2. iOS demande l'accès à **« Mouvement et orientation »** : touche **Autoriser**.
3. iOS demande ensuite ta **position** : touche **Autoriser lors de l'utilisation de l'app** (ou **Autoriser une fois**).
4. Pose le téléphone à plat. Quand le cube doré arrive en haut et que le halo s'allume, tu es face à la Qibla.

Sur iPhone, l'autorisation des capteurs est souvent redemandée à chaque ouverture de l'app : c'est normal.

**Si tu as refusé par erreur :**

- **Position** : *Réglages → Confidentialité et sécurité → Service de localisation*. Vérifie qu'il est activé, puis ouvre **Sites web Safari** et choisis **Lorsque l'app est active**. Sinon, choisis simplement ta ville dans l'onglet Qibla : la direction sera tout aussi juste.
- **Mouvement** : ferme complètement l'app (balaye-la vers le haut dans le sélecteur d'apps), rouvre-la et touche à nouveau **Activer la boussole**. Si la question ne revient pas : *Réglages → Apps → Safari → Avancé → Données de sites web*, supprime `github.io`, puis réessaie. Exporte une sauvegarde avant, par précaution.
- Vérifie aussi *Réglages → Confidentialité et sécurité → Service de localisation → Services système → **Calibrage de la boussole*** (doit être activé).

**Si l'app affiche « Calibration nécessaire »** : fais plusieurs grands 8 dans l'air avec le téléphone, loin des objets métalliques et des coques ou supports aimantés.

## 6. Mettre l'app à jour après une modification

1. Modifie les fichiers voulus, sur ordinateur.
2. Ouvre `sw.js` et **incrémente la version** tout en haut :
   ```js
   const CACHE_VERSION = 'v2'; // était 'v1'
   ```
   **Ne saute pas cette étape**, sinon l'iPhone continuera d'afficher l'ancienne version, gardée en cache pour le mode hors ligne.
3. Envoie les fichiers modifiés sur GitHub : dans le dépôt, **Add file → Upload files**, glisse les fichiers, puis **Commit changes**. Ils remplacent les anciens.
4. Attends 1 à 2 minutes que GitHub Pages republie le site.
5. Sur l'iPhone, ouvre l'app avec Internet. Ferme-la et rouvre-la si besoin. Un message **« Nouvelle version installée — Recharger »** apparaît : touche **Recharger**.
6. Le numéro de version est affiché en bas de l'onglet Compteur (*Réglages & sauvegarde*).

Tes données ne sont **pas** effacées par une mise à jour. Exporte quand même une sauvegarde avant une grosse modification.

## 7. Sauvegarder son historique

- **Exporter** : onglet Compteur → *Réglages & sauvegarde* → **Exporter une sauvegarde**. La feuille de partage s'ouvre : choisis **Enregistrer dans Fichiers** (iCloud Drive), AirDrop ou Mail.
- **Importer** : **Importer une sauvegarde**, puis choisis le fichier `.json`. Les données actuelles sont remplacées, après confirmation.
- Pense à exporter une sauvegarde de temps en temps, et avant de supprimer l'app de l'écran d'accueil : supprimer l'icône **efface ses données**.
