# Vamoz

Séances de sport sur mesure : musculation, Super Set, vélo d’intérieur et WOD, adaptés à chaque personne et au matériel du lieu.
Appli web installable (PWA), qui fonctionne hors ligne. Les données restent sur le téléphone : aucun compte, aucun serveur.

Version 1.8.0

## Mettre l’appli en ligne avec GitHub Pages

1. Dépose **tous les fichiers de ce dossier** à la racine du dépôt (pas dans un sous-dossier).
2. Dans le dépôt : **Settings › Pages › Build and deployment › Source : Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
3. Après une ou deux minutes, l’adresse s’affiche en haut de la même page : `https://<ton-identifiant>.github.io/<nom-du-dépôt>/`.

## Installer sur iPhone

1. Ouvre l’adresse dans **Safari**.
2. Bouton **Partager** › **Sur l’écran d’accueil** › **Ajouter**.
3. Lance Vamoz depuis l’icône : elle s’ouvre en plein écran et marche sans réseau.

## Mettre à jour

Remplace les fichiers du dépôt par ceux de la nouvelle version (même dépôt, même adresse). L’appli installée récupère la nouvelle version au lancement suivant ; ferme-la puis rouvre-la une seconde fois si l’ancienne s’affiche encore.

## Sauvegarder ses données

Tout est enregistré dans le téléphone, dans l’appli installée. Pense à exporter une sauvegarde de temps en temps :
**Réglages › Sauvegarde › Exporter mes données › Enregistrer le fichier** (puis « Enregistrer dans Fichiers »).
Pour restaurer : **Réglages › Sauvegarde › Importer une sauvegarde › Depuis un fichier**.
Les sauvegardes faites avec l’ancienne version « Vif » sont acceptées.

## Fichiers

- `index.html`, `app.css`, `*.js` : l’application ; `lang-*.js` : traductions (voir `LANGUES.md`).
- `zones.js` : zones travaillées (plusieurs au choix) et types de mouvements, pour des séances sans doublon.
- `posture.js` : option Posture (musculation et Super Set) et séance Mobilité posture.
- `sw.js` : mode hors ligne (changer le numéro de `CACHE` à chaque nouvelle version).
- `archivo-latin-wdth-normal.woff2` : police Archivo (Omnibus-Type, licence SIL Open Font License 1.1).
- `icon*.png`, `apple-touch-icon.png`, `icon.svg`, `manifest.webmanifest` : icônes et fiche d’installation.
