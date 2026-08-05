/**
 * =============================================================================
 *  GESTION DES COMMANDES RESTAURANT & SALON DE THÉ PRO — BACKEND
 * =============================================================================
 *  Une seule Web App fait office d'API REST-like pour :
 *    - le menu client (public, lecture seule)
 *    - le dashboard cuisine, caisse, admin (protégés par code PIN)
 *  Toute la donnée vit dans le Google Sheet lié à ce script. Aucun accès
 *  Google Sheets n'est jamais exposé côté navigateur : seul ce script y touche.
 *
 *  DÉPLOIEMENT
 *  1. Extensions > Apps Script sur votre Google Sheet, collez ce fichier.
 *  2. Exécutez `initialiserFeuilles` une fois (menu Exécuter) pour créer
 *     les onglets et les codes PIN par défaut.
 *  3. Déployer > Nouveau déploiement > Application Web
 *       Exécuter en tant que : Moi
 *       Qui a accès : Tout le monde
 *  4. Copiez l'URL /exec dans assets/js/config.js (API_URL).
 * =============================================================================
 */

const SHEET_MENU = "Menu";
const SHEET_COMMANDES = "Commandes";
const SHEET_STYLE = "Style";
const DRIVE_FOLDER_NAME = "Resto-SaaS — Images Plats";
const TOKEN_TTL_SEC = 6 * 60 * 60; // 6h

/* ============================= INITIALISATION ============================= */

function initialiserFeuilles() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const menu = ss.getSheetByName(SHEET_MENU) || ss.insertSheet(SHEET_MENU);
  if (menu.getLastRow() === 0) {
    menu.appendRow(["ID","Categorie","Nom","Description","Prix","ImageURL","Disponible","Ordre"]);
    menu.appendRow(["1","Boissons chaudes","Thé à la menthe","Thé vert, menthe fraîche, sucre","250","","TRUE","1"]);
    menu.appendRow(["2","Pâtisseries","Baklawa","Assortiment de pâtisseries orientales","350","","TRUE","2"]);
  }

  const cmd = ss.getSheetByName(SHEET_COMMANDES) || ss.insertSheet(SHEET_COMMANDES);
  if (cmd.getLastRow() === 0) {
    cmd.appendRow(["OrderID","Table","DateHeure","Statut","Items","Commentaire","Total","ModePaiement","DateMaj"]);
  }

  const style = ss.getSheetByName(SHEET_STYLE) || ss.insertSheet(SHEET_STYLE);
  if (style.getLastRow() === 0) {
    style.appendRow(["Cle","Valeur"]);
    style.appendRow(["NomEtablissement", "Mon Restaurant"]);
    style.appendRow(["LogoURL", ""]);
    style.appendRow(["BanniereHautURL", ""]);
    style.appendRow(["BanniereBasURL", ""]);
    style.appendRow(["CouleurPrimaire", "#14302A"]);
    style.appendRow(["CouleurAccent", "#C79A46"]);
    style.appendRow(["TexteAccueil", "Bienvenue — composez votre commande"]);
    style.appendRow(["NbTables", "20"]);
  }

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("PIN_CUISINE")) props.setProperty("PIN_CUISINE", "1234");
  if (!props.getProperty("PIN_CAISSE")) props.setProperty("PIN_CAISSE", "5678");
  if (!props.getProperty("PIN_ADMIN")) props.setProperty("PIN_ADMIN", "9999");
  if (!props.getProperty("PIN_SERVEUR")) props.setProperty("PIN_SERVEUR", "1111");
}

/* ============================= ROUTAGE HTTP ============================= */

function doGet(e) {
  try {
    const action = e.parameter.action;
    let data;
    switch (action) {
      case "getMenu": data = getMenu(); break;
      case "getOrders":
        requireRole(e.parameter.token, ["cuisine","caisse","serveur","admin"]);
        data = getOrders(e.parameter.statuts);
        break;
      case "getStyle": data = getStyle(); break;
      case "getKPI":
        requireRole(e.parameter.token, ["admin"]);
        data = getKPI(e.parameter.periode);
        break;
      default: throw new Error("Action inconnue : " + action);
    }
    return jsonOut({ ok: true, data });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    let data;
    switch (action) {
      case "auth": data = auth(body.role, body.code); break;
      case "submitOrder": data = submitOrder(body); break;
      case "updateOrderStatus": data = updateOrderStatus(body, requireRole(body.token, ["cuisine","caisse","serveur","admin"])); break;
      case "addDish": data = addDish(body, requireRole(body.token, ["admin"])); break;
      case "updateDish": data = updateDish(body, requireRole(body.token, ["admin"])); break;
      case "deleteDish": data = deleteDish(body, requireRole(body.token, ["admin"])); break;
      case "uploadImage": data = uploadImage(body, requireRole(body.token, ["admin"])); break;
      case "updateStyle": data = updateStyle(body, requireRole(body.token, ["admin"])); break;
      default: throw new Error("Action inconnue : " + action);
    }
    return jsonOut({ ok: true, data });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ============================= AUTH / SÉCURITÉ ============================= */

function auth(role, code) {
  const props = PropertiesService.getScriptProperties();
  const map = { cuisine: "PIN_CUISINE", caisse: "PIN_CAISSE", admin: "PIN_ADMIN", serveur: "PIN_SERVEUR" };
  const key = map[role];
  if (!key) throw new Error("Rôle inconnu");
  const expected = props.getProperty(key);
  if (String(code) !== String(expected)) return { valid: false };

  const token = Utilities.getUuid();
  CacheService.getScriptCache().put(token, role, TOKEN_TTL_SEC);
  return { valid: true, token };
}

function requireRole(token, allowed) {
  const role = token ? CacheService.getScriptCache().get(token) : null;
  if (!role || allowed.indexOf(role) === -1) {
    throw new Error("Accès refusé — session expirée, reconnectez-vous.");
  }
  return role;
}

/* ============================= MENU ============================= */

function getMenu() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MENU);
  const rows = sh.getDataRange().getValues();
  const headers = rows.shift();
  return rows
    .filter(r => r[0] !== "")
    .map(r => rowToObj(headers, r))
    .filter(d => String(d.Disponible).toUpperCase() !== "FALSE")
    .sort((a, b) => (Number(a.Ordre) || 0) - (Number(b.Ordre) || 0));
}

function addDish(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MENU);
  const id = String(Date.now());
  sh.appendRow([id, body.categorie || "", body.nom || "", body.description || "", body.prix || 0, body.imageURL || "", "TRUE", body.ordre || 99]);
  return { id };
}

function updateDish(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MENU);
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(body.id)) {
      const r = i + 1;
      sh.getRange(r, 2).setValue(body.categorie);
      sh.getRange(r, 3).setValue(body.nom);
      sh.getRange(r, 4).setValue(body.description);
      sh.getRange(r, 5).setValue(body.prix);
      if (body.imageURL) sh.getRange(r, 6).setValue(body.imageURL);
      sh.getRange(r, 7).setValue(body.disponible === false ? "FALSE" : "TRUE");
      if (body.ordre !== undefined) sh.getRange(r, 8).setValue(body.ordre);
      return { updated: true };
    }
  }
  throw new Error("Plat introuvable");
}

function deleteDish(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MENU);
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(body.id)) {
      sh.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  throw new Error("Plat introuvable");
}

/* ============================= IMAGES (DRIVE) ============================= */

function uploadImage(body) {
  const folder = getOrCreateFolder();
  const bytes = Utilities.base64Decode(body.base64);
  const blob = Utilities.newBlob(bytes, body.mimeType || "image/jpeg", body.filename || ("plat_" + Date.now() + ".jpg"));
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const url = "https://drive.google.com/uc?export=view&id=" + file.getId();
  return { url, fileId: file.getId() };
}

function getOrCreateFolder() {
  const it = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

/* ============================= COMMANDES ============================= */

function submitOrder(body) {
  if (!body.table) throw new Error("Numéro de table manquant");
  if (!body.items || !body.items.length) throw new Error("Panier vide");

  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_COMMANDES);
  const orderId = "CMD-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "Europe/Paris", "yyMMdd-HHmmss");
  const total = body.items.reduce((s, it) => s + (Number(it.prix) * Number(it.qty)), 0);
  const now = new Date().toISOString();

  sh.appendRow([orderId, body.table, now, "Reçue", JSON.stringify(body.items), body.commentaire || "", total, "", now]);
  return { orderId, total };
}

function getOrders(statutsCsv) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_COMMANDES);
  const rows = sh.getDataRange().getValues();
  const headers = rows.shift();
  const filtre = statutsCsv ? statutsCsv.split(",") : null;

  return rows
    .filter(r => r[0] !== "")
    .map(r => rowToObj(headers, r))
    .map(o => ({ ...o, Items: safeParse(o.Items) }))
    .filter(o => !filtre || filtre.includes(o.Statut))
    .sort((a, b) => new Date(a.DateHeure) - new Date(b.DateHeure));
}

function updateOrderStatus(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_COMMANDES);
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(body.orderId)) {
      const r = i + 1;
      sh.getRange(r, 4).setValue(body.statut);
      sh.getRange(r, 9).setValue(new Date().toISOString());
      if (body.modePaiement) sh.getRange(r, 8).setValue(body.modePaiement);
      return { updated: true };
    }
  }
  throw new Error("Commande introuvable");
}

/* ============================= STYLE / IDENTITÉ ============================= */

function getStyle() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_STYLE);
  const rows = sh.getDataRange().getValues();
  const obj = {};
  rows.forEach(r => { if (r[0]) obj[r[0]] = r[1]; });
  return obj;
}

function updateStyle(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_STYLE);
  const rows = sh.getDataRange().getValues();
  Object.keys(body.style || {}).forEach(cle => {
    let trouve = false;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === cle) {
        sh.getRange(i + 1, 2).setValue(body.style[cle]);
        trouve = true;
        break;
      }
    }
    if (!trouve) sh.appendRow([cle, body.style[cle]]);
  });
  return { updated: true };
}

/* ============================= KPI ============================= */

function getKPI(periode) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_COMMANDES);
  const rows = sh.getDataRange().getValues();
  const headers = rows.shift();
  const commandes = rows.filter(r => r[0] !== "").map(r => rowToObj(headers, r));

  const bornes = bornesPeriode(periode || "jour");
  const dansPeriode = commandes.filter(c => {
    const d = new Date(c.DateHeure);
    return d >= bornes.debut && d <= bornes.fin;
  });

  const payees = dansPeriode.filter(c => c.Statut === "Payée");
  const ca = payees.reduce((s, c) => s + Number(c.Total || 0), 0);
  const nbCommandes = dansPeriode.length;
  const panierMoyen = payees.length ? ca / payees.length : 0;

  const servies = dansPeriode.filter(c => c.Statut === "Servie" || c.Statut === "Payée");
  const tempsMoyenMin = servies.length
    ? servies.reduce((s, c) => s + (new Date(c.DateMaj) - new Date(c.DateHeure)) / 60000, 0) / servies.length
    : 0;

  const compteurPlats = {};
  dansPeriode.forEach(c => {
    safeParse(c.Items).forEach(it => {
      compteurPlats[it.nom] = (compteurPlats[it.nom] || 0) + Number(it.qty || 0);
    });
  });
  const topPlats = Object.entries(compteurPlats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nom, qty]) => ({ nom, qty }));

  const parPaiement = {};
  payees.forEach(c => {
    const m = c.ModePaiement || "Non renseigné";
    parPaiement[m] = (parPaiement[m] || 0) + Number(c.Total || 0);
  });

  return {
    periode: periode || "jour",
    nbCommandes,
    chiffreAffaires: ca,
    panierMoyen,
    tempsServiceMoyenMin: Math.round(tempsMoyenMin),
    topPlats,
    parPaiement
  };
}

function bornesPeriode(periode) {
  const now = new Date();
  const debut = new Date(now);
  debut.setHours(0, 0, 0, 0);
  if (periode === "semaine") {
    const jour = (debut.getDay() + 6) % 7; // lundi = 0
    debut.setDate(debut.getDate() - jour);
  } else if (periode === "mois") {
    debut.setDate(1);
  } else if (periode === "annee") {
    debut.setMonth(0, 1);
  }
  return { debut, fin: now };
}

/* ============================= UTILITAIRES ============================= */

function rowToObj(headers, row) {
  const o = {};
  headers.forEach((h, i) => { o[h] = row[i]; });
  return o;
}

function safeParse(json) {
  try { return JSON.parse(json); } catch { return []; }
}
