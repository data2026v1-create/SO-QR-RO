# Déploiement complet — de A à Z

Suivez ces étapes **dans l'ordre exact**, sans en sauter aucune. Chaque étape
dit précisément où cliquer.

---

## PARTIE 1 — Le Google Sheet (la base de données)

### Étape 1.1 — Créer le Sheet
1. Allez sur [sheets.google.com](https://sheets.google.com).
2. Cliquez sur **Vierge** (+) pour créer une nouvelle feuille de calcul.
3. En haut à gauche, renommez-la, par exemple : `Resto SaaS — Données`.

### Étape 1.2 — Ouvrir l'éditeur de script
1. Menu du haut : **Extensions** → **Apps Script**.
2. Un nouvel onglet s'ouvre avec un éditeur de code et un fichier
   `Code.gs` déjà présent, contenant juste :
   ```js
   function myFunction() {}
   ```

### Étape 1.3 — Coller le code du backend
1. Dans l'éditeur Apps Script, sélectionnez **tout** le contenu par défaut
   (`Ctrl+A` puis `Suppr`).
2. Ouvrez le fichier `apps-script/Code.gs` fourni, copiez **tout** son
   contenu, et collez-le dans l'éditeur Apps Script.
3. En haut à gauche, cliquez sur l'icône de **disquette** (💾) ou faites
   `Ctrl+S` pour enregistrer. Un nom de projet vous sera demandé
   (ex : `Resto SaaS Backend`) — validez.

### Étape 1.4 — Initialiser les feuilles et les codes PIN
1. En haut de l'éditeur, à côté du bouton **▷ Exécuter**, il y a un menu
   déroulant qui liste les fonctions du script.
2. Cliquez dessus et choisissez **`initialiserFeuilles`**.
3. Cliquez sur **▷ Exécuter**.
4. Une fenêtre **Autorisation requise** apparaît :
   - Cliquez **Vérifier les autorisations**.
   - Choisissez votre compte Google.
   - Vous verrez un écran "Google n'a pas validé cette application" —
     c'est normal (c'est votre propre script). Cliquez **Paramètres avancés**
     puis **Accéder à [nom du projet] (non sécurisé)**.
   - Cliquez **Autoriser**.
5. En bas de l'éditeur, un panneau **Exécution** doit afficher
   **Exécution terminée** sans erreur.
6. Revenez à l'onglet du Google Sheet : vous devez maintenant voir
   **3 nouveaux onglets en bas** : `Menu`, `Commandes`, `Style`, chacun
   avec des données d'exemple.

Si vous ne voyez pas ces onglets ou si l'exécution affiche une erreur en
rouge, **ne continuez pas** — dites-moi le message d'erreur exact.

### Étape 1.5 — Déployer comme Application Web
1. Retournez dans l'éditeur Apps Script.
2. En haut à droite : bouton bleu **Déployer** → **Nouveau déploiement**.
3. À côté de "Sélectionner le type", cliquez sur l'icône ⚙️ (roue dentée)
   et choisissez **Application Web**.
4. Remplissez :
   - **Description** : `v1` (ou ce que vous voulez)
   - **Exécuter en tant que** : **Moi (votre-email@gmail.com)**
   - **Qui a accès** : **Tout le monde**  
     ⚠️ Pas "Tout le monde avec un compte Google" — bien **Tout le monde**.
5. Cliquez **Déployer**.
6. Une nouvelle autorisation peut être demandée : refaites les clics de
   l'étape 1.4.4.
7. Une fenêtre affiche une **URL de l'application Web**, qui ressemble à :
   ```
   https://script.google.com/macros/s/AKfycbx.........................../exec
   ```
8. **Copiez cette URL en entier** (bouton "Copier" à côté). Gardez-la de côté.
9. Cliquez **OK / Terminé**.

### Étape 1.6 — Vérifier que l'API répond
1. Ouvrez un nouvel onglet de navigateur.
2. Collez l'URL copiée, et ajoutez à la fin `?action=getStyle`, par exemple :
   ```
   https://script.google.com/macros/s/AKfycbx..................../exec?action=getStyle
   ```
3. Appuyez sur Entrée.
4. **Résultat attendu** : une page qui affiche du texte brut ressemblant à :
   ```json
   {"ok":true,"data":{"NomEtablissement":"Mon Restaurant", ...}}
   ```
   Si vous voyez ça → l'API fonctionne, passez à la Partie 2.

   Si vous voyez autre chose, voir le dépannage tout en bas de ce guide.

---

## PARTIE 2 — Connecter le front-end à cette API

### Étape 2.1 — Modifier `config.js`
1. Sur votre ordinateur, ouvrez le fichier `assets/js/config.js` du projet
   (avec le Bloc-notes, VS Code, ou tout éditeur de texte).
2. Remplacez la ligne :
   ```js
   API_URL: "COLLEZ_ICI_VOTRE_URL_APPS_SCRIPT_/exec",
   ```
   par (avec **votre** URL copiée à l'étape 1.5.8, qui se termine bien par `/exec`) :
   ```js
   API_URL: "https://script.google.com/macros/s/AKfycbx.................../exec",
   ```
3. Vous pouvez aussi ajuster `RESTAURANT_NOM` et `DEVISE` ici si vous le
   souhaitez.
4. **Enregistrez le fichier.**

⚠️ Erreur la plus fréquente : oublier d'enregistrer, ou laisser un espace /
guillemet en trop autour de l'URL. Copiez-collez sans rien ajouter.

---

## PARTIE 3 — Mettre le site en ligne (GitHub Pages)

### Étape 3.1 — Créer le dépôt GitHub
1. Allez sur [github.com](https://github.com) et connectez-vous (créez un
   compte gratuit si besoin).
2. Cliquez sur **+** (en haut à droite) → **New repository**.
3. **Repository name** : par exemple `resto-saas`.
4. Laissez **Public** coché.
5. Cliquez **Create repository**.

### Étape 3.2 — Envoyer les fichiers du projet
**Option simple (sans ligne de commande) :**
1. Sur la page de votre nouveau dépôt vide, cliquez sur le lien
   **uploading an existing file**.
2. Faites glisser **tous les fichiers et dossiers** du projet (`index.html`,
   `menu.html`, `admin.html`, `cuisine.html`, `caisse.html`, `serveur.html`,
   `manifest.json`, `sw.js`, le dossier `assets/`, le dossier `apps-script/`,
   `README.md`) dans la zone de dépôt.
   - Important : glissez le **contenu** du dossier `resto-saas`, pas le
     dossier `resto-saas` lui-même, pour que `index.html` soit à la racine
     du dépôt.
3. En bas, cliquez **Commit changes**.

### Étape 3.3 — Activer GitHub Pages
1. Dans votre dépôt, allez dans **Settings** (onglet en haut).
2. Menu de gauche : **Pages**.
3. Sous **Build and deployment** → **Source** : choisissez **Deploy from a branch**.
4. **Branch** : choisissez `main`, dossier `/ (root)`. Cliquez **Save**.
5. Attendez 1 à 2 minutes, puis rechargez la page : une bannière verte
   affiche l'URL de votre site, du type :
   ```
   https://votre-compte.github.io/resto-saas/
   ```

### Étape 3.4 — Tester
1. Ouvrez cette URL.
2. Cliquez sur **⚙️ Administration** en bas de page.
3. Entrez le code **`9999`**.
4. Si tout est bien branché, le tableau de bord admin s'ouvre (sans message
   "Failed to fetch").
5. Testez aussi `Cuisine` (`1234`), `Caisse` (`5678`), `Service en salle`
   (`1111`), et `menu.html?table=1` pour le côté client.

---

## Dépannage — messages d'erreur courants

| Ce que vous voyez | Cause | Solution |
|---|---|---|
| `Failed to fetch` | `API_URL` vide/placeholder, ou pas encore poussé sur GitHub, ou déploiement Apps Script pas public | Refaire Étape 1.6 (tester l'URL seule), puis vérifier Étape 2.1 et que le fichier a bien été mis à jour sur GitHub |
| Page Google "Vous devez demander l'accès" / connexion Google demandée | "Qui a accès" n'est pas sur **Tout le monde** | Refaire Étape 1.5, bien choisir **Tout le monde** |
| `{"ok":false,"error":"Accès refusé..."}` | Normal pour `getOrders`/`getKPI` sans code — ne concerne pas `getStyle`/`getMenu` | Ignorer si c'est juste le test `?action=getStyle` qui fonctionne |
| `{"ok":false,"error":"Action inconnue : ..."}` | Ancienne version du script encore active | Apps Script → **Déployer > Gérer les déploiements** → crayon ✏️ → **Nouvelle version** → **Déployer** |
| Le code PIN dit toujours "Code invalide" | `initialiserFeuilles` n'a jamais été exécuté (Étape 1.4) | Exécuter `initialiserFeuilles`, vérifier que les onglets `Menu`/`Commandes`/`Style` existent |
| Le site GitHub Pages affiche une page blanche ou 404 | `index.html` n'est pas à la racine du dépôt | Vérifier l'arborescence dans **Code** sur GitHub : `index.html` doit apparaître directement, pas dans un sous-dossier |
| Après modification du code Apps Script, rien ne change | Il faut redéployer une nouvelle version, l'édition seule ne suffit pas | **Déployer > Gérer les déploiements** → crayon → **Nouvelle version** → **Déployer** |

---

Si un point bloque, dites-moi **à quelle étape exacte** (numéro) et **ce que
vous voyez précisément à l'écran** (texte de l'erreur, capture si possible) —
je pourrai cibler la correction directement.
