# Vamoz — langues

Langues incluses : français (langue source), anglais, espagnol, allemand, italien, portugais (Brésil).
Le français sert de clé de traduction : chaque texte affiché est cherché tel quel dans le dictionnaire de la langue.
Seul le dictionnaire de la langue utilisée est chargé.

## Ajouter une langue

1. Copier `lang-en.js` en `lang-xx.js` (xx = code de la langue, par ex. `nl`).
2. Dans ce fichier, remplacer `registerLang("en", …)` par `registerLang("xx", …)` et traduire **uniquement les valeurs** (à droite des deux-points). Garder les variables entre accolades telles quelles : `{n}`, `{name}`, `{w}`…
3. Dans `i18n.js`, ajouter la langue à `LANGS`, par ex. `{ k: "nl", n: "Nederlands" }`.
4. Dans `sw.js`, ajouter `"lang-xx.js"` à la liste `FILES` et changer le numéro de `CACHE` (sinon les téléphones gardent l’ancienne version).

La langue du téléphone est détectée automatiquement ; chacun peut la changer dans Réglages. Une clé non traduite s’affiche en français (aucun écran vide).

Unités : le choix kg / lb est indépendant de la langue (Réglages). Les données restent stockées en kilos.
