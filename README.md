# Solitaire des Mots

Jeu de solitaire à associations, en français, **hors ligne, sans pub et sans achat**. Usage personnel.

## Règles

- En haut, 3 à 6 **emplacements** (selon le niveau). On y pose une **carte catégorie** (dorée), puis les cartes qui vont avec.
- Chaque niveau a **plus de catégories que d'emplacements** : +2 à +3 en facile, +3 à +4 en moyen, +4 à +6 en difficile, jusqu'à 11 catégories. Il faut choisir lesquelles poser, et les terminer pour libérer la place.
- Une catégorie contient de 3 à 8 cartes, soit **uniquement des mots**, soit **uniquement des icônes**.
- Les cartes se déplacent **uniquement en les faisant glisser** (un simple toucher ne fait rien, sauf sur la pioche et en mode Joker).
- Dans les colonnes, on empile des cartes d'une même catégorie. Une **carte catégorie peut se poser sur une carte de sa catégorie**, mais **rien ne se pose sur une carte catégorie**. Une colonne vide accepte n'importe quelle carte.
- Une colonne avec un **cadenas** s'ouvre avec la **clé de la même couleur**. Les clés sont toujours dans une autre colonne, jamais dans la pioche. Certains niveaux n'ont pas de cadenas.
- Chaque action coûte 1 coup : piocher, déplacer une carte ou une pile, utiliser une clé.
- **Outils** : Annuler remet les cartes en place mais **ne rend pas les coups**. Indice et Joker retirent chacun une étoile. Mode zen : coups illimités.
- Les **clés restent visibles** (couleur et icône) même face cachée dans les colonnes.
- La difficulté est tirée au hasard à chaque niveau (facile 20 %, moyen 40 %, difficile 40 %). Chaque niveau est résolu par un solveur (recherche en faisceau) avant d'être proposé, et le nombre de coups est fixé au-dessus de la solution la plus courte trouvée : +12 % (+2) en facile, +5 % (+1) en moyen, et **zéro marge en difficile** (il faut égaler le solveur). 3 étoiles = faire aussi bien que le solveur. Les niveaux sont générés en arrière-plan (`worker.js`) : le suivant est préparé pendant que tu joues.
- Une catégorie ne revient pas avant 75 parties. Le pack de base contient 735 catégories : 596 de mots et 139 d'icônes.

## Obtenir l'APK

### Option A — GitHub (rien à installer)
1. Crée un dépôt **privé** sur GitHub et envoie-y ce dossier (`git init`, `git add .`, `git commit`, `git push`).
2. Onglet **Actions** : le workflow « Construire l'APK » se lance tout seul (environ 5 minutes).
3. Ouvre l'exécution terminée, puis télécharge l'artefact `solitaire-des-mots-apk`. C'est un zip qui contient `app-debug.apk`.

### Option B — Android Studio sur ton PC
1. Installe Node.js 22 et Android Studio.
2. Dans ce dossier, lance : `npm ci` puis `npx cap sync android`.
3. Ouvre le dossier `android/` dans Android Studio, puis *Build › Build App Bundle(s) / APK(s) › Build APK(s)*.
   En ligne de commande, c'est `cd android && ./gradlew assembleDebug`.
4. L'APK se trouve dans `android/app/build/outputs/apk/debug/app-debug.apk`.

### Installer sur le Samsung
Copie l'APK sur le téléphone et ouvre-le. Android demandera d'autoriser l'installation depuis cette source (Paramètres › Applications › Accès spécial › Installer applis inconnues). Play Protect peut afficher un avertissement, car l'application n'est pas publiée sur le Play Store : choisis « Installer quand même ».

## Packs de mots personnels
Réglages › Packs de mots : importe un fichier JSON, ou télécharge-le depuis un lien (c'est la seule fonction qui utilise Internet).

```json
{
  "nom": "Mon pack",
  "categories": [
    { "nom": "Desserts maison", "type": "mots",   "elements": ["Tarte", "Flan", "Crumble", "Moelleux"] },
    { "nom": "Smileys",         "type": "icones", "elements": ["😀", "😎", "🤓"] }
  ]
}
```
Chaque catégorie doit avoir entre 3 et 8 éléments. Au-delà de 8, seuls les 8 premiers sont gardés.

## Modifier le contenu
- Catégories : `data/*.txt`. Une ligne par catégorie : `type;Nom;groupe;élément1,élément2,…`. Le type vaut `w` (mots) ou `i` (icônes). Deux catégories du même groupe ne sont jamais dans le même niveau.
- Pour régénérer `www/data.js` : `python3 tools/build_data.py`
- Pour tester le générateur : `node tools/test_engine.js 300`
- Pour régénérer l'icône et l'écran de démarrage : `python3 tools/make_icons.py`

## Structure
- `www/` : le jeu (HTML, CSS, JavaScript, polices), sans dépendance réseau
  - `engine.js` : règles, générateur de niveaux, solveur
  - `app.js` : interface
- `android/` : projet Android (Capacitor)
- `.github/workflows/build-apk.yml` : compilation automatique de l'APK
