/**
 * Client API — parle au Web App Google Apps Script.
 * GET  -> lectures (menu, commandes, style, kpi)
 * POST -> écritures (commande, statut, plat, image, style, auth)
 * Le POST est envoyé en text/plain pour rester une "requête simple"
 * (évite le pré-vol CORS qu'Apps Script ne sait pas gérer).
 */
const Api = (() => {
  const BASE = () => window.APP_CONFIG.API_URL;

  async function get(action, params = {}) {
    const url = new URL(BASE());
    url.searchParams.set("action", action);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url.toString(), { method: "GET" });
    return handle(res);
  }

  async function post(action, payload = {}) {
    const res = await fetch(BASE(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    });
    return handle(res);
  }

  async function handle(res) {
    if (!res.ok) throw new Error("Erreur réseau (" + res.status + ")");
    const data = await res.json();
    if (data && data.ok === false) throw new Error(data.error || "Erreur serveur");
    return data;
  }

  return { get, post };
})();

/* ---------- Formatage ---------- */
function formatMoney(n) {
  const cfg = window.APP_CONFIG || {};
  try {
    return new Intl.NumberFormat(cfg.LOCALE || "fr-FR", {
      style: "currency",
      currency: cfg.DEVISE || "EUR",
      maximumFractionDigits: 2
    }).format(n);
  } catch {
    return (Number(n) || 0).toFixed(2) + " " + (cfg.DEVISE || "");
  }
}

function formatHeure(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function tempsEcoule(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "à l'instant";
  if (mins === 1) return "1 min";
  return mins + " min";
}

/* ---------- Toast ---------- */
let toastTimer;
function showToast(msg, type = "ok") {
  let el = document.getElementById("global-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "global-toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = "toast show" + (type === "error" ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

/* ---------- Portail PIN réutilisable ----------
   Usage : PinGate.protect({ role:'cuisine', title:'Cuisine', onSuccess: fn })
   Le code n'est jamais stocké ni comparé côté client : il est vérifié par
   le backend (action=auth). Une session de courte durée est gardée en
   mémoire d'onglet (sessionStorage) pour éviter de re-saisir à chaque clic. */
const PinGate = (() => {
  const sessions = {}; // en mémoire uniquement — pas de stockage navigateur

  function hasSession(role) {
    return !!sessions[role];
  }

  function grant(role, token) {
    sessions[role] = token || "ok";
  }

  function render(role, title) {
    const wrap = document.createElement("div");
    wrap.className = "pin-screen";
    wrap.id = "pin-screen";
    wrap.innerHTML = `
      <div class="table-chip" style="width:52px;height:52px;font-size:1.1rem;">${title[0]}</div>
      <h2 style="color:var(--paper-2)">${title}</h2>
      <p class="eyebrow" style="color:var(--brass)">Code d'accès requis</p>
      <div class="pin-dots" id="pin-dots"></div>
      <div class="pin-error" id="pin-error"></div>
      <div class="pin-grid" id="pin-grid"></div>
    `;
    document.body.appendChild(wrap);

    const dotsEl = wrap.querySelector("#pin-dots");
    const gridEl = wrap.querySelector("#pin-grid");
    const errEl = wrap.querySelector("#pin-error");
    let entered = "";
    const LEN = 4;

    function paintDots() {
      dotsEl.innerHTML = "";
      for (let i = 0; i < LEN; i++) {
        const d = document.createElement("div");
        d.className = "pin-dot" + (i < entered.length ? " filled" : "");
        dotsEl.appendChild(d);
      }
    }
    paintDots();

    const keys = ["1","2","3","4","5","6","7","8","9","⌫","0","OK"];
    keys.forEach(k => {
      const b = document.createElement("button");
      b.className = "pin-key";
      b.type = "button";
      b.textContent = k;
      b.addEventListener("click", () => onKey(k));
      gridEl.appendChild(b);
    });

    async function onKey(k) {
      if (k === "⌫") { entered = entered.slice(0, -1); paintDots(); return; }
      if (k === "OK") { return submit(); }
      if (entered.length < LEN) { entered += k; paintDots(); }
      if (entered.length === LEN) submit();
    }

    async function submit() {
      errEl.textContent = "";
      try {
        const res = await Api.post("auth", { role, code: entered });
        if (res && res.valid) {
          grant(role, res.token);
          wrap.remove();
          document.dispatchEvent(new CustomEvent("pin-ok"));
        } else {
          throw new Error("Code invalide");
        }
      } catch (e) {
        errEl.textContent = e.message || "Code invalide";
        entered = "";
        paintDots();
      }
    }
  }

  function protect({ role, title, onSuccess }) {
    if (hasSession(role)) { onSuccess(); return; }
    document.addEventListener("pin-ok", () => onSuccess(), { once: true });
    render(role, title);
  }

  function logout(role) {
    delete sessions[role];
    location.reload();
  }

  function token(role) {
    return sessions[role];
  }

  return { protect, logout, hasSession, token };
})();
