/**
 * CONFIGURATION GLOBALE
 * -----------------------------------------------------------------------
 * 1. Déployez apps-script/Code.gs comme "Application Web" dans Google Apps
 *    Script (Exécuter en tant que : Moi | Accès : Tout le monde).
 * 2. Collez l'URL /exec obtenue ci-dessous dans API_URL.
 * 3. C'est le SEUL endroit à modifier pour connecter le front-end à votre
 *    Google Sheet. Rien côté client ne référence Google Sheets directement :
 *    la synchronisation est invisible pour l'utilisateur final.
 */
window.APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbz8K7Beg1xA88TqSG6kOUYb14nRHhf_uPUX_lEKC_bjzMVF1icoow6S8pEwlFAkVRsu/exec",
  RESTAURANT_NOM: "Salon Pro",
  DEVISE: "DZD",
  LOCALE: "fr-DZ",
  NB_TABLES_DEFAUT: 30
};
