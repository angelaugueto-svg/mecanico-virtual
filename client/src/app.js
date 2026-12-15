/* Motolab AA — Mecánico Virtual (frontend standalone).
   Plan gratis (15-dic-2026): registro gratis, 10 preguntas al día por
   persona, respuestas programadas de Cheo (sin gasto para nadie).
   Sin "Angela" en lo que ven los clientes: aquí solo "Motolab AA". */
"use strict";

const API = "/api";
const WA_DISPLAY = "0422-720-1274";
const TOKEN_KEY = "mv_token";
const ADMIN_TOKEN_KEY = "mv_admin_token";
const FIRST_QUESTIONS = ["No enciende", "Hace un ruido raro", "Se apaga o pierde fuerza"];
const TZ = "America/Caracas";

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const show = (el) => el.classList.remove("hidden");
const hide = (el) => el.classList.add("hidden");
function showError(msg) {
  const el = $("error");
  if (!msg) { hide(el); el.textContent = ""; return; }
  el.textContent = msg;
  show(el);
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function fmtDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: TZ }).format(new Date(iso));
  } catch { return new Date(iso).toLocaleDateString(); }
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* Formato automático: teléfono 0412-1234567 */
function formatPhoneInput(input) {
  const digits = input.value.replace(/\D/g, "").slice(0, 11);
  input.value = digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}
function attachFormatters() {
  for (const id of ["reg-phone", "login-phone", "adm-reg-phone"]) {
    const el = $(id);
    if (el) el.addEventListener("input", () => formatPhoneInput(el));
  }
  // PIN: solo números, máximo 12 (así no puede quedar una letra por error).
  for (const id of ["admin-new-pin", "admin-pin"]) {
    const el = $(id);
    if (el) el.addEventListener("input", () => { el.value = el.value.replace(/\D/g, "").slice(0, 12); });
  }
}

/* ---------- API ---------- */
async function api(path, { method = "GET", body, admin = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = admin ? localStorage.getItem(ADMIN_TOKEN_KEY) : localStorage.getItem(TOKEN_KEY);
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `Error ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/* ---------- estado ---------- */
let session = null; // {client, state, plan:{free, dailyLimit, remainingToday}}
let lastQuestion = "";
let currentCauses = [];
let causeIndex = 0;
let sessionTimer = null;

function showView(name) {
  for (const v of ["view-auth", "view-moto", "view-chat", "view-admin"]) hide($(v));
  show($(name));
  // La presentación (Cheo) solo se ve antes de entrar al chat o al panel.
  const hero = $("hero");
  if (hero) {
    if (name === "view-auth" || name === "view-moto") show(hero);
    else hide(hero);
  }
  showError(null);
}

/* ---------- sesión / ruteo ---------- */
async function loadSession() {
  try {
    session = await api("/session");
  } catch (e) {
    if (e.status === 401 || e.status === 404) {
      localStorage.removeItem(TOKEN_KEY);
      session = null;
      return null;
    }
    throw e;
  }
  return session;
}

function routeByState() {
  const logoutBtn = $("nav-logout");
  if (!session) {
    hide(logoutBtn);
    showView("view-auth");
    return;
  }
  show(logoutBtn);
  // Plan gratis: registrado → datos de la moto → chat. Sin paso de pago.
  if (!motoComplete()) {
    showView("view-moto");
    return;
  }
  showView("view-chat");
  renderMotoSummary();
  renderChatStatus();
  loadHistory();
}

/* Paso de la moto: los 4 datos tienen que estar para avanzar al chat. */
function motoComplete() {
  const m = motoFields();
  return Boolean(m.brand && m.model && m.year && m.cc);
}

function renderMotoSummary() {
  const m = motoFields();
  const el = $("moto-summary-text");
  if (!el) return;
  el.textContent = m.brand && m.model
    ? `Tu moto: ${m.brand} ${m.model}${m.year ? `, ${m.year}` : ""}${m.cc ? `, ${m.cc}` : ""}`
    : "Tu moto: sin datos";
}

function renderChatStatus() {
  const c = session?.client || {};
  $("chat-user").textContent = c.username ? `@${c.username} · ${c.phone || ""}` : "—";
  const badge = $("chat-state");
  badge.textContent = "Plan gratis";
  badge.className = "badge active";
  const plan = session?.plan || {};
  const limit = typeof plan.dailyLimit === "number" ? plan.dailyLimit : 10;
  $("chat-plan").textContent = `${limit} preguntas gratis al día`;
  const remaining = plan.remainingToday;
  const daysEl = $("chat-days");
  if (typeof remaining === "number") {
    daysEl.textContent = remaining > 0 ? `Te quedan ${remaining} hoy` : "Límite de hoy alcanzado";
    daysEl.className = "badge " + (remaining > 0 ? "ok" : "out");
  } else {
    daysEl.textContent = "";
    daysEl.className = "badge";
  }
}

async function refreshSessionSilently() {
  try {
    await loadSession();
    // Si está en el panel de administración, no sacarla de ahí.
    const adminEl = $("view-admin");
    if (adminEl && !adminEl.classList.contains("hidden")) return;
    if (!session) { routeByState(); return; }
    if (!$("view-chat").classList.contains("hidden")) renderChatStatus();
  } catch { /* sin conexión: se reintenta al minuto siguiente */ }
}

function startSessionTimer() {
  if (sessionTimer) clearInterval(sessionTimer);
  sessionTimer = setInterval(refreshSessionSilently, 60_000);
}

/* ---------- chat ---------- */
function addMessage({ who, text, greeting = false, showGuided = false }) {
  const log = $("chat-log");
  const div = document.createElement("div");
  div.className = `msg ${who === "user" ? "user" : "cheo"}${greeting ? " greeting" : ""}`;
  const whoEl = document.createElement("span");
  whoEl.className = "who" + (who === "user" ? " user-who" : "");
  whoEl.textContent = who === "user" ? "Tú" : "Cheo";
  div.appendChild(whoEl);
  const body = document.createElement("div");
  body.textContent = text;
  div.appendChild(body);

  if (showGuided) {
    const g = document.createElement("div");
    g.className = "guided";
    const mk = (label, mode) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = label;
      b.addEventListener("click", () => sendGuided(mode));
      return b;
    };
    g.append(mk("Ya lo revisé, no es eso", "not-that"), mk("¡Era eso!", "solved"),
             mk("Explícame más fácil", "explain-easier"), mk("¿Cómo lo hago?", "how-to"));
    div.appendChild(g);
  }
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

function renderQuickChips(questions, withFollowup) {
  const wrap = $("quick-chips");
  wrap.innerHTML = "";
  if (withFollowup) {
    const p = document.createElement("p");
    p.className = "followup";
    p.textContent = "¿No te quedó claro? Sigue preguntándole a Cheo";
    wrap.appendChild(p);
  }
  for (const q of questions) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = q;
    b.addEventListener("click", () => ask(q, "question"));
    wrap.appendChild(b);
  }
}

function motoFields() {
  const v = (id) => $(id).value.trim();
  const out = {};
  if (v("moto-brand")) out.brand = v("moto-brand");
  if (v("moto-model")) out.model = v("moto-model");
  if (v("moto-year")) out.year = v("moto-year");
  if (v("moto-cc")) out.cc = v("moto-cc");
  return out;
}

/* Los datos de la moto se guardan en este teléfono: se escriben una sola vez. */
const MOTO_KEY = "mv_moto";
function saveMoto() {
  try { localStorage.setItem(MOTO_KEY, JSON.stringify(motoFields())); } catch {}
}
function loadMoto() {
  try {
    const m = JSON.parse(localStorage.getItem(MOTO_KEY) || "{}");
    const map = { brand: "moto-brand", model: "moto-model", year: "moto-year", cc: "moto-cc" };
    for (const [key, id] of Object.entries(map)) {
      if (m[key] && $(id)) $(id).value = m[key];
    }
  } catch {}
}

async function ask(message, mode = "question", causeIdx = undefined) {
  if (!message.trim()) return;
  showError(null);
  // Cheo no responde sin los datos de la moto (los 4 datos).
  if (mode === "question" && !motoComplete()) {
    showError("Primero completa los datos de tu moto, para que Cheo te ayude bien.");
    showView("view-moto");
    return;
  }
  if (mode === "question") {
    lastQuestion = message;
    currentCauses = [];
    causeIndex = 0;
    addMessage({ who: "user", text: message });
  }
  $("ask-input").value = "";
  renderQuickChips([], false);
  try {
    const res = await api("/ask", {
      method: "POST",
      body: { message, mode, ...(causeIdx !== undefined ? { causeIndex: causeIdx } : {}), ...motoFields() },
    });
    if (res.plan) {
      session = { ...session, plan: res.plan };
      renderChatStatus();
    }
    if (res.greeting) {
      addMessage({ who: "cheo", greeting: true, text: "¡Hola! Soy Cheo, el mecánico. ¿En qué te puedo ayudar?" });
    }
    if (Array.isArray(res.causes) && res.causes.length) {
      currentCauses = res.causes;
    }
    if (mode === "question") causeIndex = 0;
    addMessage({
      who: "cheo",
      text: res.answer || "",
      showGuided: mode !== "solved" && !res.limited && currentCauses.length > 0,
    });
    renderQuickChips(FIRST_QUESTIONS, true);
  } catch (e) {
    showError(`No se pudo enviar la pregunta: ${e.message}`);
    renderQuickChips(FIRST_QUESTIONS, true);
  }
}

async function sendGuided(mode) {
  if (!lastQuestion) return;
  if (mode === "not-that") {
    // Pasa a la siguiente causa sin repetir las descartadas.
    const next = causeIndex + 1;
    addMessage({ who: "user", text: "Ya lo revisé, no es eso" });
    if (!currentCauses.length || next >= currentCauses.length) {
      currentCauses = [];
      addMessage({
        who: "cheo",
        text: `Ya descartamos las causas más probables. Lo mejor es que lo revise un mecánico presencial, o escríbenos por WhatsApp al ${WA_DISPLAY} y te ayudamos.`,
        showGuided: false,
      });
      return;
    }
    causeIndex = next;
    await ask(lastQuestion, "not-that", causeIndex);
    return;
  }
  const labels = { solved: "¡Era eso!", "explain-easier": "Explícame más fácil", "how-to": "¿Cómo lo hago?" };
  addMessage({ who: "user", text: labels[mode] || mode });
  await ask(lastQuestion, mode, causeIndex);
}

async function loadHistory() {
  try {
    const res = await api("/history");
    const items = res.consultations || [];
    if (!items.length) {
      renderQuickChips(FIRST_QUESTIONS, false);
      return;
    }
    // El historial trae solo las últimas 48 h; se muestra en orden cronológico.
    for (const c of [...items].reverse()) {
      addMessage({ who: "user", text: c.question });
      addMessage({ who: "cheo", text: c.answer, showGuided: false });
    }
    renderQuickChips(FIRST_QUESTIONS, true);
  } catch {
    renderQuickChips(FIRST_QUESTIONS, false);
  }
}

/* ---------- auth cliente ---------- */
function bindAuth() {
  $("tab-register").addEventListener("click", () => {
    $("tab-register").classList.add("active");
    $("tab-login").classList.remove("active");
    show($("form-register")); hide($("form-login"));
  });
  $("tab-login").addEventListener("click", () => {
    $("tab-login").classList.add("active");
    $("tab-register").classList.remove("active");
    show($("form-login")); hide($("form-register"));
  });

  $("form-register").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError(null);
    try {
      const res = await api("/register", {
        method: "POST",
        body: { username: $("reg-username").value.trim(), phone: $("reg-phone").value.trim() },
      });
      localStorage.setItem(TOKEN_KEY, res.token);
      session = { client: res.client, state: res.state, plan: res.plan || null };
      await loadSession();
      routeByState();
    } catch (err) {
      if (err.status === 409) {
        showError("Ese usuario ya lo tiene otra cuenta o ese número ya está registrado. Prueba con otro usuario o entra con tu cuenta.");
      } else {
        showError(`No se pudo registrar: ${err.message}`);
      }
    }
  });

  $("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError(null);
    try {
      const res = await api("/login", {
        method: "POST",
        body: { username: $("login-username").value.trim(), phone: $("login-phone").value.trim() },
      });
      localStorage.setItem(TOKEN_KEY, res.token);
      session = { client: res.client, state: res.state, plan: res.plan || null };
      await loadSession();
      routeByState();
    } catch (err) {
      if (err.status === 404) showError("No encontramos esa cuenta. Revisa el usuario y el teléfono, o regístrate.");
      else showError(`No se pudo entrar: ${err.message}`);
    }
  });
}

/* ---------- panel ---------- */
let adminStatus = null;

async function checkAdminStatus() {
  try {
    adminStatus = await api("/admin/status", { admin: true });
  } catch {
    adminStatus = { pinSet: false };
  }
  if (adminStatus.pinSet) {
    show($("form-admin-pin")); hide($("form-admin-setpin"));
  } else {
    hide($("form-admin-pin")); show($("form-admin-setpin"));
  }
  return adminStatus;
}

async function loadDashboard() {
  try {
    const dash = await api("/admin/dashboard", { admin: true });
    const clWrap = $("admin-clients");
    clWrap.innerHTML = "";
    const clients = dash.clients || [];
    if (!clients.length) clWrap.innerHTML = '<p class="empty">No hay clientes todavía.</p>';
    for (const c of clients) {
      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = `
        <div class="row"><strong>${esc(c.username)}</strong><span>${esc(c.phone)}</span></div>
        <div class="muted">Registrado el ${esc(fmtDate(c.createdAt))} · Consultas hoy: ${esc(String(c.consultationsToday ?? 0))} · últimas 48 h: ${esc(String(c.consultations48h ?? 0))}</div>`;
      clWrap.appendChild(div);
    }
  } catch (e) {
    // Token viejo (el servidor se reinició y lo olvidó): volver al PIN para entrar de nuevo.
    if (e.status === 401 || e.message === "unauthorized") {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      hide($("admin-dash")); show($("admin-auth"));
      $("admin-pin").value = "";
      await checkAdminStatus();
      showError(null);
      return;
    }
    showError(`No se pudo cargar el panel: ${e.message}`);
  }
}

function bindAdmin() {
  $("form-admin-setpin").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError(null);
    const pin = $("admin-new-pin").value.replace(/\D/g, "");
    if (pin.length < 4) {
      showError("El PIN debe tener al menos 4 números.");
      return;
    }
    try {
      const res = await api("/admin/set-pin", { method: "POST", admin: true, body: { pin } });
      if (res && res.adminToken) localStorage.setItem(ADMIN_TOKEN_KEY, res.adminToken);
      hide($("admin-auth")); show($("admin-dash"));
      await loadDashboard();
      showError(null);
    } catch (err) {
      if (err.message === "invalid-pin") showError("El PIN debe ser solo números, de 4 a 12.");
      else if (err.message === "pin-already-set") {
        showError("Ya hay un PIN creado. Usa el PIN para entrar.");
        await checkAdminStatus();
      }
      else showError(`No se pudo crear el PIN: ${err.message}`);
    }
  });
  $("form-admin-pin").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError(null);
    try {
      const res = await api("/admin/login", { method: "POST", admin: true, body: { pin: $("admin-pin").value } });
      localStorage.setItem(ADMIN_TOKEN_KEY, res.adminToken);
      hide($("admin-auth")); show($("admin-dash"));
      await loadDashboard();
    } catch {
      showError("PIN incorrecto.");
    }
  });
  $("form-admin-register").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError(null);
    try {
      const res = await api("/admin/register-client", {
        method: "POST", admin: true,
        body: {
          username: $("adm-reg-username").value.trim(),
          phone: $("adm-reg-phone").value.trim(),
        },
      });
      e.target.reset();
      if (res && res.message) showError(res.message);
      await loadDashboard();
    } catch (err) {
      showError(`No se pudo registrar al cliente: ${err.message}`);
    }
  });
  $("btn-export").addEventListener("click", async () => {
    try {
      const token = localStorage.getItem(ADMIN_TOKEN_KEY);
      const res = await fetch(`${API}/admin/export`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "clientes-mecanico-virtual.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      showError(`No se pudo descargar el respaldo: ${e.message}`);
    }
  });
  $("btn-cleanup").addEventListener("click", async () => {
    try {
      await api("/admin/cleanup", { method: "POST", admin: true });
      await loadDashboard();
    } catch (e) {
      showError(`No se pudo limpiar: ${e.message}`);
    }
  });
  $("btn-admin-logout").addEventListener("click", () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    hide($("admin-dash")); show($("admin-auth"));
    $("admin-pin").value = "";
    checkAdminStatus();
  });
}

async function openAdmin() {
  showView("view-admin");
  await checkAdminStatus();
  if (localStorage.getItem(ADMIN_TOKEN_KEY)) {
    hide($("admin-auth")); show($("admin-dash"));
    await loadDashboard();
  } else {
    show($("admin-auth")); hide($("admin-dash"));
  }
}

/* ---------- arranque ---------- */
async function init() {
  attachFormatters();
  loadMoto();
  for (const id of ["moto-brand", "moto-model", "moto-year", "moto-cc"]) {
    const el = $(id);
    if (el) el.addEventListener("input", saveMoto);
  }
  bindAuth();
  bindAdmin();

  $("form-ask").addEventListener("submit", (e) => {
    e.preventDefault();
    ask($("ask-input").value.trim(), "question");
  });
  $("form-moto").addEventListener("submit", (e) => {
    e.preventDefault();
    saveMoto();
    if (!motoComplete()) {
      showError("Faltan datos de tu moto: llena marca, modelo, año y cilindrada.");
      return;
    }
    routeByState();
  });
  $("btn-edit-moto").addEventListener("click", () => showView("view-moto"));
  $("nav-chat").addEventListener("click", async () => {
    if (localStorage.getItem(TOKEN_KEY)) {
      await loadSession();
      routeByState();
    } else {
      showView("view-auth");
    }
  });
  $("nav-admin").addEventListener("click", openAdmin);
  $("nav-logout").addEventListener("click", () => {
    localStorage.removeItem(TOKEN_KEY);
    session = null;
    $("chat-log").innerHTML = "";
    routeByState();
  });

  if (location.hash === "#admin") {
    await openAdmin();
  } else if (localStorage.getItem(TOKEN_KEY)) {
    try {
      await loadSession();
    } catch (e) {
      showError(`No se pudo conectar con el servidor: ${e.message}`);
    }
    routeByState();
  } else {
    routeByState();
  }
  startSessionTimer();
}

init();
