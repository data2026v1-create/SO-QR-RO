# Gestion des Commandes Restaurant & Salon de Thé Pro

SaaS complet de commande à table : le client scanne le QR de sa table, compose
son panier sur un menu moderne, et la commande part instantanément vers trois
écrans internes (**Cuisine**, **Service en salle**, **Caisse**), avec un
**Admin** pour piloter le menu, l'identité visuelle et les KPI. Toute la
donnée vit dans un Google Sheet, jamais exposée directement au client.

## Architecture

```
Client (QR) ──► menu.html ───────────┐
                                      │  Web App Apps Script (API JSON)
Cuisine (PIN 1234) ── cuisine.html ──┤
Service (PIN 1111) ── serveur.html ──┼──►  Google Sheet (Menu / Commandes / Style)
Caisse  (PIN 5678) ── caisse.html ───┤       + Google Drive (photos des plats)
Admin   (PIN 9999) ── admin.html ────┘
```

- **Front-end** : HTML5 / CSS3 / JavaScript vanilla (aucun framework, aucune
  dépendance de build) — hébergeable tel quel sur **GitHub Pages**.
- **Back-end** : un unique fichier `apps-script/Code.gs`, déployé comme
  *Web App* Google Apps Script, sert d'API REST-like (`doGet` / `doPost`).
- **Base de données** : Google Sheets (3 onglets : `Menu`, `Commandes`,
  `Style`). **Le client final n'accède jamais au Sheet ni au code admin** :
  ces pages sont protégées par code PIN vérifié côté serveur.

## 1. Créer le Google Sheet + le backend

1. Créez un nouveau Google Sheet.
2. `Extensions > Apps Script`, supprimez le contenu par défaut et collez
   `apps-script/Code.gs`.
3. Dans l'éditeur Apps Script, sélectionnez la fonction `initialiserFeuilles`
   dans le menu déroulant en haut, puis **Exécuter** (autorisez les
   permissions demandées). Cela crée les onglets `Menu`, `Commandes`,
   `Style` avec des exemples, et enregistre les codes PIN par défaut.
4. `Déployer > Nouveau déploiement` :
   - Type : **Application Web**
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
5. Copiez l'URL qui se termine par `/exec`.

## 2. Connecter le front-end

Ouvrez `assets/js/config.js` et collez l'URL dans `API_URL` :

```js
window.APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
  RESTAURANT_NOM: "Le Jardin de Thé",
  DEVISE: "DZD",
  LOCALE: "fr-DZ",
  NB_TABLES_DEFAUT: 20
};
```

C'est **le seul fichier à modifier** pour brancher tout le produit sur votre
Google Sheet — aucune autre page ne référence Google directement.

## 3. Déployer sur GitHub Pages

1. Créez un dépôt GitHub, poussez tout le contenu de ce dossier à la racine.
2. `Settings > Pages` → Source : branche `main`, dossier `/root`.
3. Votre site est en ligne sur `https://VOTRE-COMPTE.github.io/VOTRE-DEPOT/`.

## 4. Récupérer les liens de menu par table

Vous avez indiqué générer vos QR codes vous-même : il vous faut simplement
les **liens à encoder**. Allez dans **Admin → onglet "Tables & QR"** (code
`9999`) : réglez le nombre de tables, et copiez le lien de chaque table
(`.../menu.html?table=5`). Collez chaque lien dans votre générateur de QR
habituel.

Si un client ouvre le menu sans passer par un QR (`menu.html` sans
paramètre), une sélection manuelle du numéro de table s'affiche.

## 5. Codes d'accès par défaut

| Espace | Fichier | Code par défaut |
|---|---|---|
| Cuisine | `cuisine.html` | `1234` |
| Service en salle | `serveur.html` | `1111` |
| Caisse | `caisse.html` | `5678` |
| Administration | `admin.html` | `9999` |

Pour les changer, ouvrez le Google Sheet → `Extensions > Apps Script >
Propriétés du projet > Propriétés du script`, et modifiez `PIN_CUISINE`,
`PIN_SERVEUR`, `PIN_CAISSE`, `PIN_ADMIN`. Les codes ne sont jamais stockés
ni comparés côté navigateur : ils sont vérifiés par le script serveur, qui
renvoie un jeton de session temporaire (6h).

## 6. Utilisation au quotidien

- **Admin → Menu** : ajouter/modifier/supprimer un plat, uploader une photo
  (galerie ou appareil photo), organiser par catégorie et ordre d'affichage.
- **Admin → Style** : logo, bannière haute/basse, couleurs, nom et texte
  d'accueil — appliqués instantanément sur `menu.html`.
- **Admin → KPI** : ventes du jour / semaine / mois / année, panier moyen,
  temps de service moyen, plats les plus vendus, répartition des paiements.
- **Cuisine** : les commandes arrivent en temps réel (actualisation toutes
  les 6 s + signal sonore), passage `Reçue → En préparation → Prête`.
- **Service en salle** : liste des commandes prêtes à livrer, un tap pour
  confirmer la livraison à table (`Prête → Servie`).
- **Caisse** : encaissement, choix du mode de paiement, impression du
  ticket (`Ctrl/Cmd+P`, format 80 mm prêt à l'emploi).

## Sécurité (points d'attention avant mise en production)

- Les codes PIN protègent l'usage des tableaux de bord ; ils sont vérifiés
  côté serveur et génèrent un jeton temporaire. Pensez à changer les codes
  par défaut avant le lancement.
- Une Web App Apps Script en accès "Tout le monde" reste techniquement
  interrogeable directement par son URL : ne partagez jamais l'URL `/exec`
  publiquement, et changez les codes régulièrement pour un usage sensible.
- Pour un durcissement supplémentaire (RGPD, audit, journalisation), on peut
  ajouter une couche API Gateway (Cloudflare Workers, Google Cloud
  Functions) devant l'Apps Script — l'équipe peut vous accompagner sur cette
  évolution si le volume de commandes grandit.

## Évolutions possibles

- Notifications push (PWA) au serveur quand une commande passe "Prête".
- Paiement en ligne (Stripe/CIB) directement depuis `menu.html`.
- Multi-établissement (plusieurs Sheets/Sites depuis un même Admin).
- Export comptable automatisé (Google Sheets → facturation).
