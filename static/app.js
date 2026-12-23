"use strict";

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => iso(new Date());
const parse = (s) => new Date(s + "T12:00:00");
const weekdayOf = (s) => (parse(s).getDay() + 6) % 7; // 0 = lunes, como en el backend

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const KINDS = { prueba: "Prueba", entrega: "Entrega", reunion: "Reunión", otro: "Otro" };
const COUNTRIES = { CL: "Chile", AR: "Argentina", BO: "Bolivia", BR: "Brasil", CO: "Colombia", EC: "Ecuador", ES: "España", US: "Estados Unidos", MX: "México", PY: "Paraguay", PE: "Perú", UY: "Uruguay", VE: "Venezuela" };
// Calendarios académicos precargados (fuente: calendario oficial de cada U). Agregar uno por semestre.
const CALENDARS = [
  { label: "Universidad de La Serena · 2º semestre 2026", name: "ULS 2026-2", start: "2026-08-10", end: "2026-12-04", country: "CL",
    off: [["2026-09-14", "Receso Fiestas Patrias"], ["2026-09-15", "Receso Fiestas Patrias"], ["2026-09-16", "Receso Fiestas Patrias"],
      ["2026-09-17", "Receso Fiestas Patrias"], ["2026-09-18", "Independencia Nacional"],
      ["2026-10-09", "Día del funcionario y receso estudiantil"], ["2026-10-12", "Encuentro de Dos Mundos"]] },
  // calendario académico 2027 (Res. Exenta Nº 3417): de inicio a término de clases; los feriados del país se cargan solos
  { label: "Universidad de La Serena · 1er semestre 2027", name: "ULS 2027-1", term: "1-2027", start: "2027-03-15", end: "2027-07-02", country: "CL", off: [] },
  { label: "Universidad de La Serena · 2º semestre 2027", name: "ULS 2027-2", term: "2-2027", start: "2027-08-09", end: "2027-12-03", country: "CL",
    off: [["2027-09-13", "Receso Fiestas Patrias"], ["2027-09-14", "Receso Fiestas Patrias"], ["2027-09-15", "Receso Fiestas Patrias"],
      ["2027-09-16", "Receso Fiestas Patrias"], ["2027-10-08", "Día del funcionario y receso estudiantil"]] },
];
// los recesos del calendario van como días sin clases (409 = ya venía como feriado)
const cargarRecesos = async (s, cal) => {
  for (const [date, reason] of cal?.off || []) await api("POST", `/semesters/${s.id}/no-class-days`, { date, reason }, { quiet: true }).catch(() => {});
};
const COLOR = {
  verde: { cls: "bg-green-500 text-white", dot: "bg-green-500", label: "Puedes faltar" },
  amarillo: { cls: "bg-yellow-400 text-night", dot: "bg-yellow-400", label: "Justo en el límite" },
  rojo: { cls: "bg-red-500 text-white", dot: "bg-red-500", label: "No puedes faltar" },
  falta: { cls: "bg-fg text-canvas", dot: "bg-fg", label: "Falta marcada" },
  asistio: { cls: "bg-slate-200 text-slate-600", dot: "bg-slate-300", label: "Fuiste" },
  gris: { cls: "text-slate-400", dot: "bg-slate-100 border border-slate-300", label: "Sin clases" },
};
const longDate = (s) => { const d = parse(s); return `${DAYS[(d.getDay() + 6) % 7] || "Domingo"} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`; };
const shortDate = (s) => { const d = parse(s); return `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
const shiftMonth = (m, n) => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sin storage */ } },
};
let token = store.get("token");
let ME = null;

// undo (opcional): función que revierte lo recién hecho; el aviso trae un botón «Deshacer» y dura el doble
function toast(msg, bad = false, undo) {
  const el = document.createElement("div");
  el.className = `pointer-events-auto max-w-sm rounded-xl px-4 py-2 text-sm font-medium shadow-lg ${bad ? "bg-red-600 text-white" : "border border-white/10 bg-[#1a1030] text-white"}`;
  el.textContent = msg;
  if (undo) {
    const b = document.createElement("button");
    b.className = "pl-5 font-semibold underline";
    b.textContent = "Deshacer";
    b.onclick = () => { el.remove(); undo(); };
    el.append(b);
  }
  el.classList.add("toast-in");
  $("#toast").append(el);
  setTimeout(() => { el.classList.add("toast-out"); setTimeout(() => el.remove(), 250); }, undo ? 7000 : 3500);
}

// Lo que se lee del servidor (GET) queda guardado en el teléfono. Con copia guardada la pantalla aparece al tiro y se
// actualiza sola si el servidor trae algo distinto. Después de un cambio (POST, PUT, DELETE…) las copias quedan en duda:
// ahí se espera al servidor hasta SLOW_MS, para no mostrar datos de antes del cambio. Si tarda más (Render gratis se
// duerme tras 15 min) se muestra lo guardado, con un aviso de que está despertando.
const SLOW_MS = 2000, FRESH_MS = 5000;
let pending = 0, slow = false, refreshTimer;
let gen = 0; // sube con cada cambio enviado al servidor
let edited = false; // escribió o eligió algo en la pantalla desde que se dibujó
const fetched = {}; // por cada dato guardado: { gen, at } de la última respuesta del servidor
function waking(p) {
  pending++;
  const t = setTimeout(() => { slow = true; $("#waking").classList.remove("hidden"); }, SLOW_MS);
  return p.finally(() => {
    clearTimeout(t);
    if (!--pending) { slow = false; $("#waking").classList.add("hidden"); }
  });
}
const clearSaved = () => { try { Object.keys(localStorage).filter((k) => k.startsWith("api:")).forEach((k) => localStorage.removeItem(k)); } catch { /* sin storage */ } };

async function api(method, path, body, opts) {
  const key = method === "GET" && token ? "api:" + path.replace(/[?&]today=[^&]*/, "") : null; // "today" cambia a diario
  const saved = key && store.get(key), f = key && fetched[key];
  const synced = (f ? f.gen : 0) === gen; // nada cambió desde que se trajo (o desde que se abrió la app)
  if (saved && f && synced && Date.now() - f.at < FRESH_MS) return JSON.parse(saved); // recién traído: no se vuelve a pedir
  if (method !== "GET") gen++;
  const g = gen, net = waking(request(method, path, body, opts));
  if (method !== "GET") net.then(() => gen++, () => gen++); // lo pedido mientras el cambio iba en camino tampoco es confiable
  if (key) net.then((d) => { store.set(key, JSON.stringify(d)); fetched[key] = { gen: g, at: Date.now() }; }, () => {});
  if (!saved) return net;
  const late = Symbol();
  const first = synced || slow ? late : await Promise.race([net, new Promise((r) => setTimeout(r, SLOW_MS, late))]);
  if (first !== late) return first;
  // se muestra lo guardado; si llega algo distinto la pantalla se actualiza sola (salvo que ya haya escrito algo: no se le borra)
  net.then((d) => {
    if (JSON.stringify(d) === saved) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { if (!edited) render(); }, 100);
  }, () => {});
  return JSON.parse(saved);
}

async function request(method, path, body, { quiet = false } = {}) {
  const r = await fetch("/api" + path, {
    method,
    headers: { ...(body instanceof Blob ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401 && !path.startsWith("/auth")) {
    if (token) toast("Tu sesión se cerró. Vuelve a entrar", true); // venció, o cambiaron la contraseña desde otro aparato
    logout();
    throw new Error("Sesión expirada");
  }
  if (r.status === 204) return null;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = data.detail;
    const msg = typeof d === "string" ? d : (d?.[0]?.msg || "Algo salió mal").replace(/^Value error, /, "");
    if (!quiet) toast(msg, true);
    throw Object.assign(new Error(msg), { status: r.status });
  }
  return data;
}

function logout() {
  const t = token;
  navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager?.getSubscription()).then((sub) => sub && fetch("/api/push/subscribe", {
    method: "DELETE", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ endpoint: sub.endpoint }),
  })).catch(() => {});
  token = null; ME = null; store.set("token", null);
  clearSaved();
  location.hash = "#login";
}

async function activeSemester() {
  return (await api("GET", "/semesters")).find((s) => s.active) || null;
}

// ---------- diálogo ----------
let dlgLocked = false; // cuadro que hay que responder (código de recuperación): no se cierra con Escape, tocando afuera ni al cambiar de pantalla
function openDialog(html, onMount) {
  $("#dlg-body").innerHTML = html;
  const d = $("#dlg");
  if (!d.open) d.showModal();
  $$("[data-close]", d).forEach((b) => (b.onclick = () => d.close()));
  onMount?.(d);
}
const closeDialog = () => { if (!dlgLocked) $("#dlg").close(); };
$("#dlg").addEventListener("click", (e) => { if (e.target.id === "dlg") closeDialog(); });
$("#dlg").addEventListener("close", () => { if (dlgLocked) $("#dlg").showModal(); }); // Escape lo cierra igual: se vuelve a abrir

const formData = (f) => Object.fromEntries(new FormData(f));

// ---------- calendario ----------
const calMonths = {};
function calendar(el, key, colors, range, onPick, marks = new Set()) {
  const first = range.start.slice(0, 7), last = range.end.slice(0, 7);
  let m = calMonths[key] || today().slice(0, 7);
  if (m < first) m = first;
  if (m > last) m = last;
  calMonths[key] = m;
  const [y, mo] = m.split("-").map(Number);
  const pad = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  const n = new Date(y, mo, 0).getDate();
  const cells = Array(pad).fill("<div></div>");
  for (let d = 1; d <= n; d++) {
    const k = `${m}-${String(d).padStart(2, "0")}`;
    const c = colors[k];
    const ring = (k === today() ? " ring-2 ring-indigo-500 ring-offset-1" : "") + (marks.has(k) ? " relative after:absolute after:right-1 after:top-1 after:h-2 after:w-2 after:rounded-full after:bg-red-600 after:ring-2 after:ring-white" : "");
    cells.push(c && onPick // también los días sin clases: ahí se anota una clase recuperativa
      ? `<button data-date="${k}" title="${COLOR[c].label}" class="aspect-square rounded-lg text-sm ${c === "gris" ? "" : "font-semibold"} ${COLOR[c].cls}${ring}">${d}</button>`
      : `<div ${c ? `data-date="${k}"` : ""} title="${c ? COLOR[c].label : ""}" class="grid aspect-square place-items-center rounded-lg text-sm ${c ? COLOR[c].cls : "text-slate-300"}${ring}">${d}</div>`);
  }
  el.innerHTML = `
    <div class="mb-3 flex items-center justify-between">
      <button data-month-prev class="btn h-9 w-9 !p-0" ${m <= first ? "disabled" : ""} aria-label="Mes anterior">&#8249;</button>
      <h3 class="font-semibold">${MONTHS[mo - 1]} ${y}</h3>
      <button data-month-next class="btn h-9 w-9 !p-0" ${m >= last ? "disabled" : ""} aria-label="Mes siguiente">&#8250;</button>
    </div>
    <div class="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400">${["L", "M", "M", "J", "V", "S", "D"].map((d) => `<div>${d}</div>`).join("")}</div>
    <div class="grid grid-cols-7 gap-1">${cells.join("")}</div>`;
  $("[data-month-prev]", el).onclick = () => { calMonths[key] = shiftMonth(m, -1); calendar(el, key, colors, range, onPick, marks); };
  $("[data-month-next]", el).onclick = () => { calMonths[key] = shiftMonth(m, 1); calendar(el, key, colors, range, onPick, marks); };
  if (onPick) $$("button[data-date]", el).forEach((b) => (b.onclick = () => onPick(b.dataset.date)));
}

const legend = (keys = ["verde", "amarillo", "rojo", "falta", "asistio"], withTests = false) =>
  `<div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">${withTests ? `<span class="flex items-center gap-1.5"><span class="h-2 w-2 rounded-full bg-red-600"></span>Prueba</span>` : ""}${keys.map((k) => `<span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded ${COLOR[k].dot}"></span>${COLOR[k].label}</span>`).join("")}</div>`;

// ---------- código de recuperación ----------
// Se muestra una sola vez (el servidor guarda solo su hash): con el usuario y este código se pone una contraseña nueva
function showRecovery(code, then) {
  openDialog(`
    <div class="p-5">
      <h2 class="h2">🔑 Tu código de recuperación</h2>
      <p class="muted">Si olvidas tu contraseña, con tu usuario y este código pones una nueva. Guárdalo (una captura o en tus notas): no lo vas a volver a ver.</p>
      <p data-recovery-code class="mt-4 rounded-xl bg-indigo-50 p-3 text-center font-mono text-xl font-bold text-indigo-900">${esc(code)}</p>
      <div class="mt-4 grid grid-cols-2 gap-2"><button data-copy-code class="btn">Copiar</button><button data-saved class="btn-primary">Ya lo guardé</button></div>
    </div>`, (d) => {
    dlgLocked = true;
    $("[data-copy-code]", d).onclick = async () => { try { await navigator.clipboard.writeText(code); toast("Código copiado ✓"); } catch { toast(code); } };
    $("[data-saved]", d).onclick = () => { dlgLocked = false; d.close(); then?.(); };
  });
}
// Cuentas creadas antes de que existieran los códigos: tienen que crear el suyo mientras siguen con la sesión abierta,
// que es lo único que prueba que la cuenta es de ellas. Se crea al tocar el botón (no solo, por si la pestaña está de fondo).
function requireRecovery() {
  openDialog(`
    <div class="p-5">
      <h2 class="h2">🔑 Crea tu código de recuperación</h2>
      <p class="muted">Si un día olvidas tu contraseña, lo vas a necesitar para recuperar tu cuenta. Toma unos segundos.</p>
      <button data-make class="btn-primary mt-4 w-full">Crear mi código</button>
    </div>`, (d) => {
    dlgLocked = true;
    $("[data-make]", d).onclick = async () => {
      const { recovery_code } = await api("POST", "/me/recovery?missing=true");
      ME = { ...ME, has_recovery: true };
      if (recovery_code) showRecovery(recovery_code);
      else { dlgLocked = false; d.close(); } // ya lo había creado en otro aparato: ese sigue valiendo
    };
  });
}
async function newRecovery() {
  const { recovery_code } = await api("POST", "/me/recovery");
  ME = { ...ME, has_recovery: true };
  showRecovery(recovery_code, render);
}

// ---------- login ----------
let loginMode = "login";
function login(v) {
  if (loginMode === "recover") return recoverForm(v);
  const reg = loginMode === "register";
  v.innerHTML = `
    <div class="mx-auto max-w-sm pt-6">
      <h1 class="h1 text-center text-4xl">Falta con <span class="bg-gradient-to-b from-indigo-700 to-indigo-500 bg-clip-text text-transparent">cabeza</span></h1>
      <p class="muted mt-1 text-center">Calcula cuántas clases puedes faltar y ponte de acuerdo con tus amigos.</p>
      <div class="mt-6 grid grid-cols-2 rounded-full border border-fg/10 bg-surface p-1 text-sm font-medium text-fg">
        <button data-mode="login" class="rounded-full py-2 ${reg ? "" : "bg-indigo-500 text-white"}">Entrar</button>
        <button data-mode="register" class="rounded-full py-2 ${reg ? "bg-indigo-500 text-white" : ""}">Crear cuenta</button>
      </div>
      <form class="card mt-4 space-y-3">
        <label class="field">Usuario<input class="input" name="username" autocomplete="username" required autocapitalize="none"></label>
        ${reg ? `<label class="field">Nombre<input class="input" name="display_name" required maxlength="60"></label>` : ""}
        <label class="field">Contraseña<input class="input" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" required minlength="6"></label>
        <button class="btn-primary w-full py-3">${reg ? "Crear cuenta" : "Entrar"}</button>
      </form>
      ${reg ? "" : `<button data-forgot class="mt-3 w-full text-center text-sm font-medium text-indigo-600">¿Olvidaste tu contraseña?</button>`}
    </div>`;
  $$("[data-mode]", v).forEach((b) => (b.onclick = () => { loginMode = b.dataset.mode; login(v); }));
  const forgot = $("[data-forgot]", v);
  if (forgot) forgot.onclick = () => { loginMode = "recover"; login(v); };
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t, recovery_code } = await api("POST", reg ? "/auth/register" : "/auth/login", formData(e.target));
    enter(t, recovery_code);
  };
}

// con código nuevo (al crear la cuenta o al recuperarla) se muestra antes de entrar
function enter(t, code) {
  token = t; store.set("token", t); ME = null;
  clearSaved();
  if (code) showRecovery(code, () => (location.hash = "#inicio"));
  else location.hash = "#inicio";
}

function recoverForm(v) {
  v.innerHTML = `
    <div class="mx-auto max-w-sm pt-6">
      <h1 class="h1 text-center">Recuperar tu cuenta</h1>
      <p class="muted mt-1 text-center">Con tu usuario y el código de recuperación que guardaste al crear la cuenta.</p>
      <form class="card mt-4 space-y-3">
        <label class="field">Usuario<input class="input" name="username" autocomplete="username" required autocapitalize="none"></label>
        <label class="field">Código de recuperación<input class="input font-mono" name="code" required autocapitalize="characters" autocomplete="off" placeholder="XXXX-XXXX-XXXX"></label>
        <label class="field">Contraseña nueva<input class="input" name="password" type="password" autocomplete="new-password" required minlength="6"></label>
        <button class="btn-primary w-full py-3">Cambiar contraseña y entrar</button>
      </form>
      <div data-by-mail></div>
      <button data-back class="mt-3 w-full text-center text-sm font-medium text-indigo-600">Volver a entrar</button>
      <p class="mt-4 text-center text-xs text-slate-500">Sin el código ni un correo verificado no hay forma de comprobar que la cuenta es tuya: tendrás que crear una cuenta nueva.</p>
    </div>`;
  $("[data-back]", v).onclick = () => { loginMode = "login"; login(v); };
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t, recovery_code } = await api("POST", "/auth/recover", formData(e.target));
    loginMode = "login";
    toast("Contraseña cambiada ✓ Se cerraron tus otras sesiones");
    enter(t, recovery_code);
  };
  // la opción del correo aparece cuando el servidor confirma que puede enviarlos (el formulario del código no espera por eso)
  const slot = $("[data-by-mail]", v);
  api("GET", "/auth/options", null, { quiet: true }).then(({ mail }) => {
    if (!mail) return;
    slot.innerHTML = `
      <form class="card mt-4 space-y-3">
        <p class="text-sm font-medium">¿No tienes el código? Si confirmaste tu correo en Faltapp, te mandamos un enlace para cambiar la contraseña.</p>
        <label class="field">Usuario o correo<input class="input" name="login" required maxlength="254" autocapitalize="none"></label>
        <button class="btn w-full">Enviarme el enlace</button>
      </form>`;
    $("form", slot).onsubmit = async (e) => {
      e.preventDefault();
      await api("POST", "/auth/forgot", formData(e.target));
      e.target.reset();
      toast("Si esa cuenta tiene un correo confirmado, ya te enviamos el enlace (revisa el spam)");
    };
  }, () => {});
}

// ---------- enlaces que llegan por correo (se abren sin sesión, quizás en otro navegador) ----------
async function verificar(v, tok) {
  const r = await api("POST", "/auth/verify-email", { token: tok }).catch(() => null); // si falla, el motivo ya salió como aviso
  if (r && ME) ME = { ...ME, email: r.email };
  v.innerHTML = `
    <div class="mx-auto max-w-sm pt-6 text-center">
      <h1 class="h1">${r ? "✅ Correo confirmado" : "Ese enlace no sirve"}</h1>
      <p class="muted mt-2">${r ? `Si olvidas tu contraseña, te mandamos a ${esc(r.email)} un enlace para cambiarla.` : "Puede que haya vencido. Pide otro desde tu perfil."}</p>
      <a href="${token ? "#perfil" : "#login"}" class="btn-primary mt-4">${token ? "Ir a mi perfil" : "Entrar a Faltapp"}</a>
    </div>`;
}

function restablecer(v, tok) {
  v.innerHTML = `
    <div class="mx-auto max-w-sm pt-6">
      <h1 class="h1 text-center">Pon tu contraseña nueva</h1>
      <form class="card mt-4 space-y-3">
        <label class="field">Contraseña nueva<input class="input" name="password" type="password" autocomplete="new-password" required minlength="6"></label>
        <button class="btn-primary w-full py-3">Guardar y entrar</button>
      </form>
    </div>`;
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t } = await api("POST", "/auth/reset", { token: tok, ...formData(e.target) });
    toast("Contraseña cambiada ✓ Se cerraron tus otras sesiones");
    enter(t);
  };
}

// ---------- inicio ----------
// tope de horario: pares de clases de ramos distintos que se pisan el mismo día
const clashes = (courses) => {
  const xs = courses.flatMap((c) => c.slots.map((x) => ({ ...x, c })));
  return xs.flatMap((a, i) => xs.slice(i + 1)
    .filter((b) => b.weekday === a.weekday && b.c.id !== a.c.id && a.start_time < b.end_time && b.start_time < a.end_time).map((b) => [a, b]));
};

// clases de un día: la clase recuperada sale de su día original y aparece el día en que se hizo
const slotsOn = (courses, d) => courses.flatMap((c) => c.slots
  .filter((x) => (x.weekday === weekdayOf(d) && !c.makeups.some((m) => m.original === d)) || c.makeups.some((m) => m.date === d && weekdayOf(m.original) === x.weekday))
  .map((x) => ({ ...x, c }))).sort((a, b) => a.start_time.localeCompare(b.start_time));

// ---------- notas: ¿cuánto necesito? (escala chilena 1,0–7,0) ----------
const nota = (n) => (Math.round(n * 10 + 1e-9) / 10).toFixed(1).replace(".", ","); // 4,35 → 4,4 (no 4,3 por el redondeo binario)
const num = (v) => { const t = String(v ?? "").trim().replace(",", "."); return t === "" || isNaN(t) ? null : Number(t); };
const pct = (w) => String(Math.round(w * 10) / 10).replace(".", ",");
const junto = (xs) => (xs.length > 2 ? `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}` : xs.join(" y "));
function gradeCalc(g) { // → nota final si ya rindió todo, o la nota que necesita en lo que queda para llegar a la meta
  // con reparto (teoría 60% / lab 40%) el % de cada evaluación es dentro de su parte: se lleva a % de la nota final
  const sh = g?.shares, eff = (i) => (sh && i.kind ? ((sh[i.kind] ?? 0) * i.weight) / 100 : i.weight);
  const items = (g?.items || []).map((i) => ({ ...i, w: eff(i) })).filter((i) => i.w > 0), meta = g?.meta ?? 4;
  const total = items.reduce((a, i) => a + i.w, 0);
  if (!total) return null;
  const done = items.filter((i) => i.grade != null), rest = items.filter((i) => i.grade == null);
  const sum = done.reduce((a, i) => a + i.w * i.grade, 0), wRest = rest.reduce((a, i) => a + i.w, 0);
  const prom = done.length ? sum / (total - wRest) : null;
  if (!wRest) return { meta, total, prom, final: Math.round((sum / total) * 10 + 1e-9) / 10 }; // 3,95 → 4,0
  // sin contar el redondeo a favor (3,95 → 4,0): mejor que sobre a que falte
  return { meta, total, prom, rest: rest.map((i) => i.name), need: Math.ceil(((meta * total - sum) / wRest) * 10 - 1e-9) / 10, max: (sum + 7 * wRest) / total };
}
// rojo: reprobado o no alcanza ni con 7,0; amarillo: necesita más de un 5,5 en lo que queda
const riskOf = (r) => !r ? null : (r.final ?? 7) < r.meta || r.need > 7 ? "red" : r.need > 5.5 ? "yellow" : null;
const gradeText = (r) => !r ? ""
  : r.final != null ? `${r.final >= r.meta ? "✅" : "❌"} Nota final ${nota(r.final)}`
  : r.need <= 1 ? `🎉 Ya tienes el ${nota(r.meta)} asegurado`
  : r.need > 7 ? `😬 No alcanza: con 7,0 en todo llegarías a ${nota(r.max)}`
  : `Necesitas ${nota(r.need)} en ${r.rest.length > 3 ? `lo que queda (${r.rest.length} evaluaciones)` : junto(r.rest)}`;

function openGrades(c) {
  const g = c.grades || { meta: 4, items: [{ name: "Certamen 1", weight: 30 }, { name: "Certamen 2", weight: 30 }, { name: "Examen", weight: 40 }] };
  const row = (i = {}) => `
    <div data-row data-date="${i.date ?? ""}" data-kind="${i.kind ?? ""}" class="grid grid-cols-[1fr_3.25rem_3.25rem_1.75rem] items-center gap-2">
      <input class="input !mt-0" name="name" maxlength="80" placeholder="Evaluación" value="${esc(i.name ?? "")}" aria-label="Evaluación">
      <input class="input !mt-0 !px-1 text-center" name="weight" inputmode="decimal" placeholder="%" value="${i.weight != null ? pct(i.weight) : ""}" aria-label="Porcentaje de ${esc(i.name ?? "la evaluación")}">
      <input class="input !mt-0 !px-1 text-center" name="grade" inputmode="decimal" placeholder="—" value="${i.grade != null ? nota(i.grade) : ""}" aria-label="Nota de ${esc(i.name ?? "la evaluación")}">
      <button type="button" data-del-row class="h-8 w-8 rounded-full" aria-label="Quitar evaluación">&#10005;</button>
    </div>`;
  const sh = g.shares, parte = { T: "Teoría", L: "Laboratorio" };
  const rows = sh ? ["T", "L", ""].map((k) => {
    const its = g.items.filter((i) => (i.kind || "") === k && (k || true));
    return its.length ? `${k ? `<p class="mt-3 text-xs font-semibold text-slate-500">${parte[k]} · vale ${pct(sh[k] ?? 0)}%</p>` : ""}${its.map(row).join("")}` : "";
  }).join("") : g.items.map(row).join("");
  openDialog(`
    <form data-grades-form class="p-5">
      <div class="flex items-start justify-between gap-2">
        <div><h2 class="h2">📝 Notas · ${esc(c.name)}</h2><p class="muted">Pon el % de cada evaluación y las notas que ya tienes. Deja vacía la nota de lo que falta.</p></div>
        <button type="button" data-close class="btn h-9 w-9 shrink-0 !p-0" aria-label="Cerrar">&#10005;</button>
      </div>
      <div class="mt-4 grid grid-cols-[1fr_3.25rem_3.25rem_1.75rem] gap-2 px-1 text-xs font-medium text-slate-500"><span>Evaluación</span><span class="text-center">%</span><span class="text-center">Nota</span><span></span></div>
      <div data-rows class="mt-1 space-y-2">${rows}</div>
      ${sh ? `<p class="mt-2 text-xs text-slate-500">El % de cada evaluación es dentro de su parte (como en Phoenix). Las que agregues a mano cuentan como % de la nota final.</p>` : ""}
      <button type="button" data-add-row class="mt-2 text-sm font-medium text-indigo-600">+ Agregar evaluación</button>
      <label class="field mt-3">Nota que quieres sacar<input name="meta" class="input" inputmode="decimal" value="${nota(g.meta)}"></label>
      <div data-result class="mt-4 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900" aria-live="polite"></div>
      <button class="btn-primary mt-4 w-full">Guardar</button>
    </form>`, (d) => {
    const f = $("[data-grades-form]", d);
    const read = () => ({
      meta: num(f.meta.value) ?? 4,
      shares: sh,
      items: $$("[data-row]", f).map((r, n) => ({ name: r.querySelector("[name=name]").value.trim() || `Evaluación ${n + 1}`, weight: num(r.querySelector("[name=weight]").value), grade: num(r.querySelector("[name=grade]").value),
        date: r.dataset.date || undefined, kind: r.dataset.kind || undefined }))
        .filter((i) => i.weight != null || i.grade != null).map((i) => ({ ...i, weight: i.weight ?? 0 })),
    });
    const show = () => {
      const x = read(), r = gradeCalc(x), parts = {};
      x.items.forEach((i) => { const k = sh && i.kind ? i.kind : ""; parts[k] = (parts[k] || 0) + i.weight; });
      const over = Object.entries(parts).find(([, w]) => w > 100.05);
      const bad = x.items.some((i) => i.grade != null && (i.grade < 1 || i.grade > 7)) || x.meta < 1 || x.meta > 7;
      $("[data-result]", f).innerHTML = bad ? "Las notas van de 1,0 a 7,0."
        : over ? `Los porcentajes ${over[0] ? `de ${parte[over[0]].toLowerCase()} ` : ""}suman ${pct(over[1])}%: no pueden pasar de 100%.`
        : !r ? (x.items.length ? "Faltan los porcentajes de las evaluaciones (Phoenix aún no los publica): ponlos a mano si los sabes." : "Pon el porcentaje de cada evaluación.")
        : `<p class="font-semibold">${gradeText(r)}</p>${r.prom != null && r.final == null ? `<p class="mt-1">Llevas un ${nota(r.prom)} en lo rendido.</p>` : ""}${Math.abs(r.total - 100) > 0.5 ? `<p class="mt-1 opacity-80">Con los % que hay suma ${pct(r.total)}% de la nota final (calculado sobre eso).</p>` : ""}`;
    };
    const bindRows = () => $$("[data-del-row]", f).forEach((b) => (b.onclick = () => { b.closest("[data-row]").remove(); show(); }));
    $("[data-add-row]", f).onclick = () => { $("[data-rows]", f).insertAdjacentHTML("beforeend", row()); bindRows(); };
    bindRows();
    f.oninput = show;
    show();
    f.onsubmit = async (e) => {
      e.preventDefault();
      await api("PUT", `/courses/${c.id}/grades`, read());
      toast("Notas guardadas");
      closeDialog(); render();
    };
  });
}

// Teoría y laboratorio del mismo ramo van juntos: las notas se guardan en uno (el de teoría si hay)
const asignaturas = (courses) => Object.values(courses.reduce((m, c) => ((m[c.name] ||= []).push(c), m), {}))
  .map((cs) => ({ name: cs[0].name, courses: cs, anchor: cs.find((c) => c.grades) || cs.find((c) => c.kind === "T") || cs[0] }));

async function notas(v) {
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const gs = asignaturas((await api("GET", `/semesters/${sem.id}`)).courses);
  const items = (g) => [...(g.anchor.grades?.items || [])].sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  const next = gs.flatMap((g) => items(g).filter((i) => i.date >= today() && i.grade == null).map((i) => ({ ...i, g }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  const calc = gs.map((g) => ({ g, r: gradeCalc(g.anchor.grades) }));
  const now = calc.map(({ r }) => r?.final ?? r?.prom).filter((x) => x != null); // nota final o lo que lleva en lo rendido
  const avg = now.length && now.reduce((a, x) => a + x, 0) / now.length, risky = calc.filter(({ r }) => riskOf(r));
  v.innerHTML = `
    <div class="flex items-end justify-between">
      <div><h1 class="h1">Notas</h1><p class="muted">Cuánto necesitas en cada ramo para aprobar.</p></div>
      <a href="#importar" class="text-sm font-medium text-indigo-600">Importar de Phoenix</a>
    </div>
    ${now.length ? `
      <section class="card mt-4">
        <div class="flex items-baseline gap-2"><span data-promedio class="text-4xl font-bold ${avg < 4 ? "text-red-600" : ""}">${nota(avg)}</span><span class="text-sm text-slate-600">promedio del semestre</span></div>
        <p class="text-xs text-slate-500">Promedio simple de ${now.length} ramo${now.length === 1 ? "" : "s"} con notas, con lo rendido hasta ahora.</p>
        ${risky.length ? `<p class="mt-3 text-sm font-semibold">⚠️ En riesgo</p><ul data-riesgo class="mt-1 space-y-1 text-sm">${risky.map(({ g, r }) => `
          <li><span class="font-medium">${esc(g.name)}</span> <span class="${riskOf(r) === "red" ? "text-red-600" : "text-yellow-600"}">· ${gradeText(r)}</span></li>`).join("")}</ul>`
        : `<p class="mt-3 text-sm font-medium text-green-700">✅ Ningún ramo en riesgo</p>`}
      </section>` : ""}
    ${next.length ? `
      <section class="card mt-4"><h2 class="h2">Próximas evaluaciones</h2>
        <ul class="mt-2 space-y-1 text-sm">${next.map((i) => `<li class="flex gap-3"><span class="w-28 shrink-0 font-medium">${longDate(i.date).split(" ")[0]} ${shortDate(i.date)}</span><span>${esc(i.name)} <span class="text-slate-500">· ${esc(i.g.name)}</span></span></li>`).join("")}</ul>
      </section>` : ""}
    <section class="mt-4 grid gap-3 sm:grid-cols-2">${gs.map((g) => {
      const r = gradeCalc(g.anchor.grades), list = items(g), risk = riskOf(r);
      const tone = !r ? "text-slate-500" : risk === "red" ? "text-red-600" : risk === "yellow" ? "text-yellow-600" : "text-green-600";
      return `
      <article data-asignatura="${esc(g.name)}" class="card">
        <div class="flex items-start justify-between gap-2"><h3 class="font-semibold leading-tight">${esc(g.name)}</h3>
          <span class="shrink-0 text-xs text-slate-500">${g.courses.map((c) => (c.kind === "L" ? "Lab" : "Teoría")).join(" + ")}</span></div>
        ${g.anchor.grades?.shares ? `<p class="text-xs text-slate-500">Teoría ${pct(g.anchor.grades.shares.T ?? 0)}% · Lab ${pct(g.anchor.grades.shares.L ?? 0)}%</p>` : ""}
        <p class="mt-2 font-semibold ${tone}">${gradeText(r) || (list.length ? "Faltan los % de las evaluaciones" : "Aún sin evaluaciones")}</p>
        ${r?.prom != null && r.final == null ? `<p class="text-xs text-slate-500">Llevas un ${nota(r.prom)} en lo rendido</p>` : ""}
        ${list.length ? `<ul class="mt-3 space-y-1 text-sm">${list.map((i) => `
          <li class="flex items-baseline gap-2"><span class="flex-1">${i.date ? `<span class="text-slate-500">${shortDate(i.date)}</span> ` : ""}${esc(i.name)}${i.kind && g.anchor.grades?.shares ? ` <span class="text-xs text-slate-500">${i.kind === "L" ? "Lab" : "Teo"}</span>` : ""}</span>
            <span class="text-xs text-slate-500">${pct(i.weight)}%</span><span class="w-8 text-right font-semibold">${i.grade != null ? nota(i.grade) : "—"}</span></li>`).join("")}</ul>` : ""}
        <button data-edit-grades="${g.anchor.id}" class="btn mt-3">${list.length ? "Editar" : "Anotar evaluaciones"}</button>
      </article>`;
    }).join("")}</section>`;
  $$("[data-edit-grades]", v).forEach((b) => (b.onclick = () => openGrades(gs.map((g) => g.anchor).find((c) => c.id === Number(b.dataset.editGrades)))));
}

// Phoenix → evaluaciones de la asignatura (teoría y lab juntos) y su reparto ("Promedio Teoría 60%" / "Laboratorio 40%")
function phoenixItems(rows) {
  const t = rows.find((r) => r.section[1] === "T"), shares = t && Object.keys(t.shares).length ? t.shares : undefined;
  const items = rows.flatMap((r) => r.evals.map((e) => ({ ...e, kind: r.section[1] })));
  if (shares?.L && !rows.some((r) => r.section[1] === "L")) items.push({ name: "Laboratorio", weight: 100, kind: "L" }); // notas de lab aún no publicadas
  return { shares, items };
}

// antes de marcar una falta: cómo queda el ramo con una más
const ifSkip = (c, past) => {
  const n = c.quedan - 1;
  const tone = n < 0 ? "text-red-600" : n === 0 ? "text-yellow-600" : "text-slate-500";
  const text = n < 0 ? "repruebas por asistencia" : n === 0 ? "quedas sin margen" : `te quedan ${n} falta${n > 1 ? "s" : ""}`;
  return `<span data-if-skip class="block text-xs ${tone}">Si ${past ? "faltaste" : "faltas"}, ${text}</span>`;
};
// para el «Deshacer» de un aviso: deja las faltas de ese día como estaban
const undoAbsences = (method, body) => async () => { await api(method, "/absences", body); render(); };

function courseCard(c) {
  const tone = c.quedan < 0 ? "text-red-600" : c.quedan === 0 ? "text-yellow-600" : "text-green-600";
  const msg = c.quedan < 0 ? "Reprobado por asistencia" : c.quedan === 0 ? "Sin margen: no faltes más" : c.quedan === 1 ? "falta disponible" : "faltas disponibles";
  const just = c.justificadas ?? 0, pct = (n) => `${Math.round((100 * n) / c.dictadas)}%`; // ??: copia guardada de antes
  return `
    <article data-course="${c.id}" class="card">
      <div class="flex items-start justify-between gap-2">
        <h3 class="font-semibold leading-tight">${esc(c.name)}</h3>
        <span class="shrink-0 rounded-full ${c.kind === "L" ? "bg-amber-100 text-amber-800" : "bg-indigo-100 text-indigo-800"} px-2 py-0.5 text-xs font-medium">${c.kind === "L" ? "Lab" : "Teoría"} · ${c.min_pct}%</span>
      </div>
      <div class="mt-2 flex items-baseline gap-2"><span data-quedan class="text-4xl font-bold ${tone}">${c.quedan}</span><span class="text-sm text-slate-600">${msg}</span></div>
      <p class="mt-1 text-xs text-slate-500">Van ${c.dictadas} de ${c.total} clases · mínimo ${c.minimo} · faltaste ${c.reales}${c.planeadas ? ` · planeas ${c.planeadas}` : ""}</p>
      ${c.dictadas ? `<p data-pct class="mt-1 text-xs text-slate-500">Asistencia <b class="text-green-600">${pct(c.dictadas - c.reales - just)}</b> · Justificado <b>${pct(just)}</b> · Inasistencia <b class="text-red-600">${pct(c.reales)}</b></p>` : ""}
      ${c.faltar_todo ? `<p class="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-medium text-green-700">🎉 Ya puedes faltar a todas las que quedan (${c.restantes - c.planeadas})</p>` : ""}
      ${c.makeups.map((m) => `<p class="mt-2 flex items-center gap-2 text-xs text-slate-500"><span class="flex-1">🔁 Clase del ${shortDate(m.original)} recuperada el ${longDate(m.date).toLowerCase()}</span><button data-unmakeup="${m.id}" class="h-7 w-7 shrink-0 rounded-full" aria-label="Quitar recuperación del ${shortDate(m.date)}">&#10005;</button></p>`).join("")}
      ${c.justified?.length ? `<p class="mt-2 text-xs text-slate-500">✅ Justificadas: ${c.justified.map(shortDate).join(", ")}</p>` : ""}
      ${c.ir_seguido ? `<p class="mt-2 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">💪 Ve a ${c.ir_seguido.clases === 1 ? "la próxima clase" : `las próximas ${c.ir_seguido.clases} clases`} (hasta el ${shortDate(c.ir_seguido.hasta)}) y después puedes faltar a ${c.ir_seguido.luego === 1 ? "la que queda" : `las ${c.ir_seguido.luego} que quedan`}</p>` : ""}
    </article>`;
}

async function inicio(v) {
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const [s, pstate] = await Promise.all([api("GET", `/semesters/${sem.id}/summary?today=${today()}`), pushState()]);
  const pushBanner = ["off", "ios"].includes(pstate) && !store.get("push-banner-off");
  const careerBanner = !ME.career && !store.get("career-banner-off");
  const wd = Object.entries(s.weekdays);
  // las 2 últimas jornadas con clases (hasta hoy): marcar una falta es 1 toque, sin buscar en el calendario
  const recent = Object.keys(s.calendar).filter((d) => d <= today() && s.calendar[d] !== "gris").sort().slice(-2).reverse();
  const dayLabel = (d) => (d === today() ? "Hoy" : d === iso(new Date(Date.now() - 864e5)) ? "Ayer" : longDate(d));
  // topes: en ese bloque va a un ramo y el otro queda como falta desde hoy (o se turna y marca día a día)
  const absent = new Set(s.absences.map((a) => `${a.slot_id}|${a.date}`));
  const ahead = (x) => Object.keys(s.calendar).filter((d) => d >= today() && s.calendar[d] !== "gris" && weekdayOf(d) === x.weekday);
  const pending = (x) => ahead(x).filter((d) => !absent.has(`${x.id}|${d}`)).length;
  const after = (x) => { // cómo queda el ramo de x si deja de ir a ese bloque
    const n = x.c.quedan - pending(x);
    return n < 0 ? `Reprobarías ${esc(x.c.name)}` : n === 0 ? `${esc(x.c.name)} queda sin margen` : `${esc(x.c.name)}: te quedarían ${n} falta${n > 1 ? "s" : ""}`;
  };
  const tope = ([a, b]) => {
    const key = `tope-${a.id}-${b.id}`, goA = !pending(b) && pending(a) > 0, goB = !pending(a) && pending(b) > 0;
    const turno = !goA && !goB && store.get(key) === "turno", calm = goA || goB || turno;
    const opt = (go, skip, on) => `
      <button data-tope-go="${go.id}" data-tope-skip="${skip.id}" data-switch="${pending(go) ? "" : 1}" aria-pressed="${on}" class="rounded-xl border p-3 text-left ${on ? "border-indigo-500 bg-indigo-500 text-white" : "border-fg/10 bg-surface text-fg"}">
        <span class="block font-medium">Voy a ${esc(go.c.name)}</span><span class="block text-xs opacity-80">${after(skip)}</span></button>`;
    return `
      <section data-tope class="mt-4 rounded-2xl p-4 ${calm ? "border border-fg/10 bg-surface" : "border border-amber-500/30 bg-amber-50 text-amber-900"}">
        <h2 class="font-semibold">⚠️ Tope de horario · ${DAYS[a.weekday]} ${[a.start_time, b.start_time].sort()[0]}</h2>
        <p class="mt-1 text-sm">${goA || goB ? `Vas a ${esc((goA ? a : b).c.name)}; ${esc((goA ? b : a).c.name)} cuenta como falta en ese bloque.`
          : turno ? "Te turnas: cada semana marca en «¿Fuiste a clases?» a cuál faltaste."
          : `${esc(a.c.name)} y ${esc(b.c.name)} son a la misma hora. ¿A cuál vas? El otro queda como falta en ese bloque desde hoy.`}</p>
        <div class="mt-3 grid grid-cols-2 gap-2">${opt(a, b, goA)}${opt(b, a, goB)}</div>
        ${calm ? "" : `<button data-tope-turno="${key}" class="mt-2 text-sm font-medium underline">Me turno entre los dos</button>`}
      </section>`;
  };
  const topes = clashes(s.courses).filter(([a]) => ahead(a).length).sort(([a], [b]) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
  // pruebas de los próximos 7 días con lo que necesita en ese ramo (las notas están en el ramo ancla de la asignatura)
  const tomorrow = iso(new Date(parse(today()).getTime() + 864e5)), week = iso(new Date(parse(today()).getTime() + 7 * 864e5));
  const gs = asignaturas(s.courses);
  const pruebas = s.events.filter((e) => e.kind === "prueba" && e.date >= today() && e.date <= week)
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))
    .map((e) => { const g = gs.find((g) => g.courses.some((c) => c.id === e.course_id)); return { e, g, r: g && gradeCalc(g.anchor.grades) }; });
  const needText = (r) => !r || r.final != null ? "" : r.need > 7 ? "No alcanza ni con 7,0" : r.need <= 1 ? `Ya tienes el ${nota(r.meta)} asegurado` : `Necesitas ${nota(r.need)} en lo que queda`;
  v.innerHTML = `
    <div class="flex items-end justify-between">
      <div><p class="muted">Semestre</p><h1 class="h1">${esc(sem.name)}</h1></div>
      <div class="flex flex-col items-end gap-1 text-sm font-medium text-indigo-600"><a href="#importar">Importar de Phoenix</a><a href="#semestre">Fechas y feriados</a></div>
    </div>
    ${pushBanner ? `
      <section class="mt-4 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900">
        <span class="text-2xl" aria-hidden="true">🔔</span>
        <div class="flex-1"><p class="font-semibold">Activa las notificaciones</p>
          <p class="text-sm">Te avisamos de pruebas, de cuando te quedan pocas faltas y de tus amigos.</p>
          ${pstate === "ios" ? `<a href="#perfil" class="btn mt-2">Cómo activarlas en iPhone</a>` : `<button data-push-on class="btn-primary mt-2">Activar</button>`}</div>
        <button data-push-dismiss class="h-8 w-8 shrink-0 text-amber-700" aria-label="Cerrar aviso">&#10005;</button>
      </section>` : ""}
    ${careerBanner ? `
      <section data-career-banner class="mt-4 flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 text-indigo-900">
        <span class="text-2xl" aria-hidden="true">🎓</span>
        <div class="flex-1"><p class="font-semibold">Encuentra a tus compañeros de carrera</p>
          <p class="text-sm">Importa desde Phoenix y te recomendamos gente de tu misma carrera.</p>
          <a href="#importar" class="btn-primary mt-2">Importar de Phoenix</a></div>
        <button data-career-dismiss class="h-8 w-8 shrink-0 text-indigo-700" aria-label="Cerrar aviso">&#10005;</button>
      </section>` : ""}
    ${topes.map(tope).join("")}
    ${pruebas.length ? `
      <section data-pruebas class="card mt-4">
        <div class="flex items-baseline justify-between"><h2 class="h2">📝 Pruebas esta semana</h2><a href="#agenda" class="text-sm font-medium text-indigo-600">Agenda</a></div>
        <ul class="mt-2 space-y-2 text-sm">${pruebas.map(({ e, g, r }) => `
          <li><span class="font-medium">${e.date === today() ? "Hoy" : e.date === tomorrow ? "Mañana" : longDate(e.date)}${e.time ? ` ${e.time}` : ""}</span> · ${esc(e.title)}${g ? ` <span class="text-slate-500">· ${esc(g.name)}</span>` : ""}
            ${needText(r) ? `<span class="block text-xs font-medium ${riskOf(r) === "red" ? "text-red-600" : riskOf(r) === "yellow" ? "text-yellow-600" : "text-green-600"}">${needText(r)}</span>` : ""}</li>`).join("")}</ul>
      </section>` : ""}
    ${s.days.total ? `
      <section data-progress class="card mt-4">
        <h2 class="h2">Llevas ${s.days.done} de ${s.days.total} días de clases</h2>
        <div class="mt-2 h-2 overflow-hidden rounded-full bg-fg/10"><div class="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-indigo-700" style="width:${Math.round((100 * s.days.done) / s.days.total)}%"></div></div>
        <p class="mt-1 text-xs text-slate-500">${s.days.total - s.days.done ? `Quedan ${s.days.total - s.days.done} días de clases` : "Se terminaron las clases del semestre"}</p>
      </section>` : ""}
    ${s.ir_seguido ? `
      <section data-ir class="mt-4 rounded-2xl bg-indigo-50 p-4 text-indigo-900">
        <p class="font-semibold">💪 Si vas seguido ${s.ir_seguido.dias === 1 ? "el próximo día de clases" : `los próximos ${s.ir_seguido.dias} días de clases`} (hasta el ${longDate(s.ir_seguido.hasta).toLowerCase()}), después puedes faltar a todo lo que queda del semestre.</p>
      </section>` : ""}
    ${s.courses.length && s.courses.every((c) => c.faltar_todo) ? `
      <section class="mt-4 rounded-2xl bg-green-600 p-4 text-white">
        <p class="font-semibold">🎉 Ya puedes faltar a todo lo que queda del semestre</p>
        <p class="mt-1 text-sm opacity-90">Por asistencia ya cumples en todos tus ramos. Ojo con las pruebas: revisa tu <a href="#agenda" class="underline">Agenda</a>.</p>
      </section>` : ""}
    ${s.courses.length && recent.length ? `
      <section class="card mt-4">
        <h2 class="h2">¿Fuiste a clases?</h2>
        <p class="muted">Toca la clase a la que faltaste.</p>${recent.map((d) => {
          const marked = new Set(s.absences.filter((a) => a.date === d).map((a) => a.slot_id));
          return `
        <h3 class="mt-3 text-sm font-semibold text-slate-600">${dayLabel(d)}</h3>
        <ul class="mt-1 space-y-2">${slotsOn(s.courses, d).map((x) => `
          <li><button data-quick="${d}" data-slot-id="${x.id}" aria-pressed="${marked.has(x.id)}" class="flex w-full items-center gap-3 rounded-xl border p-3 text-left ${marked.has(x.id) ? "border-indigo-500 bg-indigo-500 text-white" : "border-fg/10 bg-surface"}">
            <span class="flex-1"><span class="font-medium">${esc(x.c.name)}</span> <span class="text-xs opacity-70">${x.c.kind === "L" ? "Lab" : "Teoría"} · ${x.start_time.slice(0, 5)}</span>${marked.has(x.id) ? "" : ifSkip(x.c, d < today())}</span>
            <span class="text-sm font-semibold">${marked.has(x.id) ? "Faltaste · deshacer" : "Falté"}</span></button></li>`).join("")}
        </ul>`;
        }).join("")}
      </section>` : ""}
    ${s.courses.length ? `
      <section class="card mt-4">
        <h2 class="h2">Días completos que aún puedes faltar</h2>
        <div class="mt-3 grid ${["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4", "grid-cols-5", "grid-cols-6"][Math.min(wd.length, 6) - 1]} gap-2">${wd.map(([w, n]) => `
          <div class="rounded-xl ${n > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"} py-2 text-center" title="Puedes faltar ${n} ${DAYS[w].toLowerCase()} más">
            <div class="text-xs font-medium">${SHORT[w]}</div><div class="text-2xl font-bold">${n}</div></div>`).join("")}
        </div>
      </section>` : `
      <section class="card mt-4 text-center">
        <p class="font-medium">Aún no cargas tu horario.</p>
        <a href="#horario" class="btn-primary mt-3">Cargar horario</a>
      </section>`}
    <section class="card mt-4"><div id="cal"></div>${legend(undefined, true)}</section>
    <section class="mt-4 grid gap-3 sm:grid-cols-2">${s.courses.map(courseCard).join("")}</section>`;
  const tests = new Set(s.events.filter((e) => e.kind === "prueba").map((e) => e.date));
  bindPush(v);
  const dismiss = $("[data-push-dismiss]", v);
  if (dismiss) dismiss.onclick = () => { store.set("push-banner-off", "1"); render(); };
  const careerOff = $("[data-career-dismiss]", v);
  if (careerOff) careerOff.onclick = () => { store.set("career-banner-off", "1"); render(); };
  $$("[data-quick]", v).forEach((b) => (b.onclick = async () => {
    const on = b.getAttribute("aria-pressed") !== "true", body = { date: b.dataset.quick, slot_ids: [Number(b.dataset.slotId)] };
    const r = await api(on ? "POST" : "DELETE", "/absences", body);
    r?.warnings?.forEach((m) => toast("⚠ " + m));
    if (on) toast(`Falta marcada en ${$(".font-medium", b).textContent}`, false, undoAbsences("DELETE", body));
    render();
  }));
  $$("[data-tope-go]", v).forEach((b) => (b.onclick = async () => {
    const on = b.getAttribute("aria-pressed") !== "true"; // tocar la opción elegida la deshace
    if (on && b.dataset.switch) await api("POST", `/slots/${b.dataset.topeGo}/rest`, { since: today(), absent: false });
    await api("POST", `/slots/${b.dataset.topeSkip}/rest`, { since: today(), absent: on });
    render();
  }));
  $$("[data-tope-turno]", v).forEach((b) => (b.onclick = () => { store.set(b.dataset.topeTurno, "turno"); render(); }));
  $$("[data-unmakeup]", v).forEach((b) => (b.onclick = async () => { await api("DELETE", `/makeups/${b.dataset.unmakeup}`); render(); }));
  calendar($("#cal", v), "home", s.calendar, { start: s.semester.start_date, end: s.semester.end_date }, (d) => openDay(s, d), tests);
}

function openDay(s, day) {
  const slots = slotsOn(s.courses, day);
  const marked = new Set(s.absences.filter((a) => a.date === day).map((a) => a.slot_id));
  const events = s.events.filter((e) => e.date === day);
  const justified = s.courses.filter((c) => c.justified?.includes(day)); // ?.: datos guardados de antes no lo traen
  const past = day < today();
  openDialog(`
    <div class="p-5">
      <div class="flex items-start justify-between">
        <div><h2 class="h2">${longDate(day)}</h2><p class="muted">${COLOR[s.calendar[day]].label}${past || !slots.length ? "" : " · futura: queda como falta planeada"}</p></div>
        <button data-close class="btn h-9 w-9 !p-0" aria-label="Cerrar">&#10005;</button>
      </div>
      ${events.map((e) => `<div class="mt-3 rounded-xl ${e.kind === "prueba" ? "bg-red-50 text-red-800" : "bg-sky-50 text-sky-800"} px-3 py-2 text-sm"><b>${KINDS[e.kind]}${e.course_id ? ` · ${esc(s.courses.find((c) => c.id === e.course_id)?.name ?? "")}` : ""}</b> · ${esc(e.title)}${e.time ? ` · ${e.time}` : ""}</div>`).join("")}
      ${justified.map((c) => `<div class="mt-3 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700"><b>Ausencia justificada</b> · ${esc(c.name)}</div>`).join("")}
      ${slots.length ? `
      <p class="mt-4 text-sm font-medium text-slate-600">Marca las clases a las que ${past ? "faltaste" : "vas a faltar"}:</p>
      <ul class="mt-2 space-y-2">${slots.map((x) => `
        <li><label class="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3">
          <input type="checkbox" data-slot="${x.id}" ${marked.has(x.id) ? "checked" : ""} class="h-5 w-5 accent-indigo-600">
          <span class="flex-1"><span class="font-medium">${esc(x.c.name)}</span> <span class="text-xs text-slate-500">${x.c.kind === "L" ? "Lab" : "Teoría"}</span>${marked.has(x.id) ? "" : ifSkip(x.c, past)}</span>
          <span class="text-xs text-slate-500">${x.start_time}–${x.end_time}</span></label></li>`).join("")}
      </ul>
      <div class="mt-4 grid grid-cols-2 gap-2">
        <button data-all class="btn-primary">Faltar todo el día</button>
        <button data-none class="btn">Quitar faltas</button>
      </div>` : ""}
      <a href="#agenda/${day}" class="mt-4 block text-center text-sm font-medium text-indigo-600">+ Agregar prueba o evento este día</a>
      ${s.courses.length ? `
      <details class="mt-4 rounded-xl border border-fg/10 p-3">
        <summary class="cursor-pointer text-sm font-medium text-fg">🔁 ¿Hubo clase recuperativa este día?</summary>
        <form data-makeup class="mt-3 space-y-3">
          <label class="field">Ramo<select class="input" name="course">${s.courses.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.kind === "L" ? "Lab" : "Teoría"})</option>`).join("")}</select></label>
          <label class="field">Recupera la clase del<select class="input" name="original"></select></label>
          <button class="btn-primary w-full">Guardar recuperación</button>
        </form>
      </details>` : ""}
    </div>`, (d) => {
    const warn = (r) => r?.warnings?.forEach((m) => toast("⚠ " + m));
    $$("[data-slot]", d).forEach((cb) => (cb.onchange = async () => {
      try {
        warn(await api(cb.checked ? "POST" : "DELETE", "/absences", { date: day, slot_ids: [Number(cb.dataset.slot)] }));
      } catch { cb.checked = !cb.checked; }
      $$("[data-if-skip]", d).forEach((h) => h.remove()); // se calcularon antes de este cambio
      render();
    }));
    if (slots.length) {
      // «Deshacer» deja el día como estaba antes del botón: se mira qué casillas había marcadas en ese momento
      const ids = (checked) => $$("[data-slot]", d).filter((cb) => cb.checked === checked).map((cb) => Number(cb.dataset.slot));
      $("[data-all]", d).onclick = async () => {
        const added = ids(false);
        warn(await api("POST", "/absences", { date: day }));
        if (added.length) toast("Día completo marcado como falta", false, undoAbsences("DELETE", { date: day, slot_ids: added }));
        closeDialog(); render();
      };
      $("[data-none]", d).onclick = async () => {
        const had = ids(true);
        await api("DELETE", "/absences", { date: day });
        if (had.length) toast("Faltas del día quitadas", false, undoAbsences("POST", { date: day, slot_ids: had }));
        closeDialog(); render();
      };
    }
    const f = $("[data-makeup]", d);
    if (f) { // clases de ese ramo que se pudieron mover a este día, la más cercana primero
      const fill = () => (f.original.innerHTML = Object.keys(s.calendar)
        .filter((x) => x !== day && slotsOn(s.courses, x).some((y) => y.c.id === Number(f.course.value)))
        .sort((a, b) => Math.abs(parse(a) - parse(day)) - Math.abs(parse(b) - parse(day)) || a.localeCompare(b))
        .map((x) => `<option value="${x}">${longDate(x)}</option>`).join(""));
      f.course.onchange = fill;
      fill();
      f.onsubmit = async (e) => {
        e.preventDefault();
        await api("POST", `/courses/${f.course.value}/makeups`, { original: f.original.value, date: day });
        toast("Recuperación guardada");
        closeDialog(); render();
      };
    }
    $$("a", d).forEach((a) => a.addEventListener("click", closeDialog));
  });
}

// ---------- horario ----------
async function horario(v) {
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const full = await api("GET", `/semesters/${sem.id}`);
  const byDay = DAYS.map((_, w) => full.courses
    .flatMap((c) => c.slots.filter((x) => x.weekday === w).map((x) => ({ ...x, course: c })))
    .sort((a, b) => a.start_time.localeCompare(b.start_time)));
  const topes = clashes(full.courses);
  const choca = (x) => topes.flatMap(([a, b]) => (a.id === x.id ? [b] : b.id === x.id ? [a] : []));
  v.innerHTML = `
    <h1 class="h1">Horario</h1>
    <p class="muted">Toca + para agregar una clase, o una clase para editarla. Teoría y laboratorio van como ramos separados.</p>
    <a href="#armar" class="card mt-4 flex items-center gap-3 border-indigo-500/30">
      <span class="flex-1"><span class="font-medium">📅 Arma tu próximo semestre</span><span class="block text-sm text-slate-500">Todas las combinaciones de secciones sin topes, y en cuáles coincides con tus amigos.</span></span>
      <span class="btn shrink-0">Ver</span>
    </a>
    <label class="card mt-4 flex cursor-pointer items-center gap-3 border-dashed">
      <span class="flex-1"><span class="font-medium">¿Eres de la ULS?</span><span class="block text-sm text-slate-500">Sube el PDF de tu horario y se cargan solos tus ramos.</span></span>
      <span class="btn-primary shrink-0">Subir PDF</span>
      <input type="file" accept="application/pdf" class="sr-only" aria-label="Subir PDF de horario ULS" data-pdf>
    </label>
    <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${DAYS.map((d, w) => `
      <section class="card !p-3">
        <div class="flex items-center justify-between">
          <h2 class="font-semibold">${d}</h2>
          <button data-add="${w}" aria-label="Agregar clase el ${d}" class="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 text-lg leading-none text-white">+</button>
        </div>
        <ul class="mt-2 space-y-2">${byDay[w].map((x) => `
          <li><button data-slot="${x.id}" class="w-full rounded-xl border px-3 py-2 text-left ${x.course.kind === "L" ? "border-amber-200 bg-amber-50" : "border-indigo-200 bg-indigo-50"}">
            <div class="text-xs text-slate-500">${x.start_time}–${x.end_time}</div>
            <div class="font-medium leading-tight">${esc(x.course.name)}</div>
            <div class="text-xs text-slate-500">${x.course.kind === "L" ? "Laboratorio" : "Teoría"} · mín. ${x.course.min_pct}%</div>
            ${choca(x).map((o) => `<div class="mt-1 text-xs font-medium text-red-600">⚠️ Choca con ${esc(o.c.name)}</div>`).join("")}
          </button></li>`).join("") || `<li class="text-sm text-slate-400">Sin clases</li>`}
        </ul>
      </section>`).join("")}
    </div>`;
  $("[data-pdf]", v).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const r = await api("POST", `/semesters/${full.id}/import-uls`, file);
    toast(r.created ? `${r.created} ramo${r.created > 1 ? "s" : ""} cargado${r.created > 1 ? "s" : ""}. Revisa el % mínimo de cada uno.` : "Esos ramos ya estaban cargados");
    const n = clashes((await api("GET", `/semesters/${full.id}`)).courses).length;
    if (n) toast(`Tienes ${n === 1 ? "un tope" : `${n} topes`} de horario: en Inicio eliges a cuál vas.`);
    render();
  };
  $$("[data-add]", v).forEach((b) => (b.onclick = () => slotDialog(full, Number(b.dataset.add))));
  $$("[data-slot]", v).forEach((b) => (b.onclick = () => {
    const course = full.courses.find((c) => c.slots.some((x) => x.id === Number(b.dataset.slot)));
    slotDialog(full, null, course, course.slots.find((x) => x.id === Number(b.dataset.slot)));
  }));
}

const slotsBody = (slots) => slots.map(({ id, weekday, start_time, end_time }) => ({ id, weekday, start_time, end_time }));

function slotDialog(full, weekday, course = null, slot = null) {
  const w = slot ? slot.weekday : weekday;
  openDialog(`
    <form class="space-y-3 p-5">
      <h2 class="h2">${slot ? "Editar clase" : "Nueva clase"} · ${DAYS[w]}</h2>
      ${course ? "" : `<label class="field">Ramo<select name="course" class="input"><option value="">Ramo nuevo…</option>${full.courses.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.kind === "L" ? "Lab" : "Teoría"})</option>`).join("")}</select></label>`}
      <div data-new class="space-y-3">
        <label class="field">Nombre del ramo<input class="input" name="name" maxlength="80" value="${esc(course?.name)}"></label>
        <div class="grid grid-cols-2 gap-3">
          <label class="field">Tipo<select class="input" name="kind"><option value="T">Teoría</option><option value="L" ${course?.kind === "L" ? "selected" : ""}>Laboratorio</option></select></label>
          <label class="field">% mínimo<input class="input" name="min_pct" type="number" min="1" max="100" value="${course?.min_pct ?? 60}"></label>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">Desde<input class="input" name="start_time" type="time" required value="${slot?.start_time ?? ""}"></label>
        <label class="field">Hasta<input class="input" name="end_time" type="time" required value="${slot?.end_time ?? ""}"></label>
      </div>
      <div class="flex flex-wrap justify-end gap-2 pt-2">
        ${slot ? `<button type="button" data-del-slot class="btn-danger mr-auto">Quitar clase</button>` : ""}
        <button type="button" data-close class="btn">Cancelar</button>
        <button class="btn-primary">Guardar</button>
      </div>
      ${slot ? `<button type="button" data-del-course class="w-full text-center text-xs text-red-600">Eliminar el ramo completo</button>` : ""}
    </form>`, (d) => {
    const f = $("form", d);
    let pctTouched = !!course;
    f.min_pct.oninput = () => (pctTouched = true);
    f.kind.onchange = () => { if (!pctTouched) f.min_pct.value = f.kind.value === "L" ? 70 : 60; };
    if (f.course) f.course.onchange = () => ($("[data-new]", d).hidden = !!f.course.value);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const x = formData(f);
      const newSlot = { weekday: w, start_time: x.start_time, end_time: x.end_time };
      const target = course || full.courses.find((c) => c.id === Number(x.course));
      if (target) {
        const slots = slotsBody(target.slots).map((s) => (slot && s.id === slot.id ? { ...s, ...newSlot } : s));
        await api("PATCH", `/courses/${target.id}`, {
          ...(course ? { name: x.name, kind: x.kind, min_pct: Number(x.min_pct) } : {}),
          slots: slot ? slots : [...slots, newSlot],
        });
      } else {
        if (!x.name?.trim()) { toast("Ponle nombre al ramo", true); return; }
        await api("POST", `/semesters/${full.id}/courses`, { name: x.name.trim(), kind: x.kind, min_pct: Number(x.min_pct), slots: [newSlot] });
      }
      closeDialog(); render();
    };
    const del = $("[data-del-slot]", d);
    if (del) del.onclick = async () => {
      if (course.slots.length === 1) await api("DELETE", `/courses/${course.id}`);
      else await api("PATCH", `/courses/${course.id}`, { slots: slotsBody(course.slots).filter((s) => s.id !== slot.id) });
      closeDialog(); render();
    };
    const delC = $("[data-del-course]", d);
    if (delC) delC.onclick = async () => {
      if (!delC.dataset.sure) { delC.dataset.sure = 1; delC.textContent = "¿Seguro? Se borran también sus faltas. Toca de nuevo."; return; }
      await api("DELETE", `/courses/${course.id}`); closeDialog(); render();
    };
  });
}

// ---------- semestre ----------
async function semestre(v) {
  const list = await api("GET", "/semesters");
  const act = list.find((s) => s.active);
  const full = act && (await api("GET", `/semesters/${act.id}`));
  const countryOpts = Object.entries(COUNTRIES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  const newForm = `
    <form data-new class="grid gap-3 sm:grid-cols-2">
      <label class="field sm:col-span-2">Calendario<select class="input" name="preset"><option value="">Otro (lo ingreso a mano)</option>${CALENDARS.map((c, i) => `<option value="${i}">${esc(c.label)}</option>`).join("")}</select></label>
      <label class="field sm:col-span-2">Nombre del semestre<input class="input" name="name" required maxlength="60" placeholder="Ej: 2026-2"></label>
      <label class="field">Inicio<input class="input" name="start_date" type="date" required></label>
      <label class="field">Término<input class="input" name="end_date" type="date" required></label>
      <label class="field sm:col-span-2">País (para cargar feriados)<select class="input" name="country_code">${countryOpts}</select></label>
      <button class="btn-primary sm:col-span-2">Crear semestre</button>
    </form>`;
  v.innerHTML = act ? `
    <h1 class="h1">Semestre</h1>
    <section class="card mt-4">
      <h2 class="h2">${esc(act.name)}</h2>
      <form data-edit class="mt-3 grid grid-cols-2 gap-3">
        <label class="field col-span-2">Nombre<input class="input" name="name" required value="${esc(act.name)}"></label>
        <label class="field">Primer día de clases<input class="input" name="start_date" type="date" required value="${act.start_date}"></label>
        <label class="field">Último día de clases<input class="input" name="end_date" type="date" required value="${act.end_date}"></label>
        <button class="btn col-span-2">Guardar cambios</button>
      </form>
    </section>
    <section class="card mt-4">
      <h2 class="h2">Días sin clases</h2>
      <p class="muted">Feriados y recesos: no cuentan como clase ni como falta.</p>
      <ul class="mt-3 divide-y divide-slate-100">${full.no_class_days.map((d) => `
        <li class="flex items-center justify-between py-2 text-sm"><span><b>${shortDate(d.date)}</b> · ${esc(d.reason) || "Sin clases"}</span>
        <button data-del-off="${d.id}" class="btn h-8 w-8 !p-0" aria-label="Quitar ${shortDate(d.date)}">&#10005;</button></li>`).join("") || `<li class="py-2 text-sm text-slate-400">Ninguno todavía</li>`}
      </ul>
      <form data-off class="mt-3 grid grid-cols-2 gap-2">
        <label class="field">Desde<input class="input" name="from" type="date" required min="${act.start_date}" max="${act.end_date}"></label>
        <label class="field">Hasta (opcional)<input class="input" name="to" type="date" min="${act.start_date}" max="${act.end_date}"></label>
        <label class="field col-span-2">Motivo<input class="input" name="reason" maxlength="100" placeholder="Ej: Receso Fiestas Patrias"></label>
        <button class="btn-primary col-span-2">Agregar días sin clases</button>
      </form>
    </section>
    ${list.length > 1 ? `<section class="card mt-4"><h2 class="h2">Otros semestres</h2><ul class="mt-2 divide-y divide-slate-100">${list.filter((s) => !s.active).map((s) => `
      <li class="flex items-center justify-between gap-2 py-2 text-sm"><span>${esc(s.name)}</span><span class="flex gap-2">
      <button data-activate="${s.id}" class="btn">Activar</button><button data-del-sem="${s.id}" class="btn-danger">Eliminar</button></span></li>`).join("")}</ul></section>` : ""}
    <details class="card mt-4"><summary class="cursor-pointer font-semibold">Nuevo semestre</summary><div class="mt-3">${newForm}</div></details>` : `
    <h1 class="h1">Crea tu semestre</h1>
    <p class="muted">Con las fechas y el país calculamos cuántas clases tendrás y cargamos los feriados.</p>
    <section class="card mt-4">${newForm}</section>`;

  const nf = $("[data-new]", v);
  nf.preset.onchange = () => {
    const c = CALENDARS[nf.preset.value];
    if (c) Object.entries({ name: c.name, start_date: c.start, end_date: c.end, country_code: c.country }).forEach(([k, val]) => (nf.elements[k].value = val));
  };
  nf.onsubmit = async (e) => {
    e.preventDefault();
    const { preset, ...body } = formData(nf);
    const cal = CALENDARS[preset];
    const s = await api("POST", "/semesters", body);
    await cargarRecesos(s, cal);
    const ok = cal || s.holidays_loaded;
    toast(ok ? "Semestre creado con feriados y recesos" : "Semestre creado. No pudimos cargar los feriados: agrégalos a mano.", !ok);
    location.hash = "#horario";
  };
  const edit = $("[data-edit]", v);
  if (edit) edit.onsubmit = async (e) => { e.preventDefault(); await api("PATCH", `/semesters/${act.id}`, formData(e.target)); toast("Guardado"); render(); };
  const off = $("[data-off]", v);
  if (off) off.onsubmit = async (e) => {
    e.preventDefault();
    const { from, to, reason } = formData(e.target);
    const end = to && to > from ? to : from;
    let added = 0;
    for (let d = parse(from); iso(d) <= end; d.setDate(d.getDate() + 1)) {
      if (d.getDay() === 0) continue; // domingo nunca tiene clases
      try { await api("POST", `/semesters/${act.id}/no-class-days`, { date: iso(d), reason }, { quiet: true }); added++; } catch (err) { if (err.status !== 409) { toast(err.message, true); break; } }
    }
    toast(added === 1 ? "Día agregado" : `${added} días agregados`);
    render();
  };
  $$("[data-del-off]", v).forEach((b) => (b.onclick = async () => { await api("DELETE", `/no-class-days/${b.dataset.delOff}`); render(); }));
  $$("[data-activate]", v).forEach((b) => (b.onclick = async () => { await api("PATCH", `/semesters/${b.dataset.activate}`, { active: true }); render(); }));
  $$("[data-del-sem]", v).forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "¿Seguro?"; return; }
    await api("DELETE", `/semesters/${b.dataset.delSem}`); render();
  }));
}

// ---------- perfil ----------
const AV = { sm: "h-7 w-7 text-xs", md: "h-10 w-10 text-base", lg: "h-24 w-24 text-3xl ring-4 ring-white" };
const avatar = (u, size = "md") => u.avatar_url
  ? `<img src="${esc(u.avatar_url)}" alt="" class="${AV[size]} shrink-0 rounded-full bg-white object-cover">`
  : `<span class="grid ${AV[size]} shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-700">${esc(u.display_name[0]?.toUpperCase())}</span>`;
const BANNERS = ["#713dff", "#0ea5e9", "#16a34a", "#f59e0b", "#ef4444", "#db2777", "#7c3aed", "#334155"];

const profileCardHtml = (p) => `
  <div data-card>
    <div class="h-20" style="background:${esc(p.banner_color)}"></div>
    <div class="px-4 pb-4">
      <div class="-mt-12">${avatar(p, "lg")}</div>
      <h2 class="mt-2 text-xl font-bold leading-tight">${esc(p.display_name)}</h2>
      <p class="text-sm text-slate-500">@${esc(p.username)}</p>
      ${p.status ? `<p class="mt-2 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">💬 ${esc(p.status)}</p>` : ""}
      ${p.career || p.year ? `<p class="mt-2 text-sm">🎓 ${esc([p.career, p.year && `${p.year}º año`].filter(Boolean).join(" · "))}</p>` : ""}
      ${p.bio ? `<p class="mt-2 whitespace-pre-line break-words text-sm">${esc(p.bio)}</p>` : ""}
      <p class="mt-3 text-xs text-slate-500"><b>${p.friends}</b> amigo${p.friends === 1 ? "" : "s"}${p.mutual ? ` · <b>${p.mutual}</b> en común` : ""}</p>
      ${p.badges.length ? `<div class="mt-3 flex flex-wrap gap-1.5">${p.badges.map((b) => `<span title="${esc(b.desc)}" class="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">${b.emoji} ${esc(b.label)}</span>`).join("")}</div>` : ""}
    </div>
  </div>`;

async function profileCard(id) {
  const p = await api("GET", `/users/${id}/profile?today=${today()}`);
  const action = id === ME.id ? `<a href="#perfil" class="btn-primary">Editar perfil</a>`
    : p.is_friend ? `<button data-fcal class="btn-primary">Ver días</button>` : `<button data-fadd class="btn-primary">Agregar</button>`;
  openDialog(`<div class="relative">${profileCardHtml(p)}
    <button data-close class="btn absolute right-3 top-3 h-9 w-9 !p-0" aria-label="Cerrar">&#10005;</button>
    <div class="grid px-4 pb-4">${action}</div></div>`, (d) => {
    const cal = $("[data-fcal]", d), add = $("[data-fadd]", d);
    if (cal) cal.onclick = () => friendCalendar(p);
    if (add) add.onclick = async () => {
      const r = await api("POST", "/friends", { username: p.username });
      toast(r.status === "accepted" ? "¡Ahora son amigos!" : "Solicitud enviada");
      closeDialog(); render();
    };
  });
}

// Recorta al centro y achica a 256px (los GIF se suben tal cual para no perder la animación)
async function squareAvatar(file) {
  if (file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height), out = Math.min(256, side);
    const c = Object.assign(document.createElement("canvas"), { width: out, height: out });
    c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
    return (await new Promise((r) => c.toBlob(r, "image/webp", 0.85))) || file;
  } catch { return file; } // el servidor valida el formato igual
}

async function perfil(v) {
  const [p, pstate] = await Promise.all([api("GET", `/users/${ME.id}/profile?today=${today()}`), pushState()]);
  const hint = (next, days) => `<small class="mt-1 block text-xs font-normal text-slate-400">${next ? `Podrás cambiarlo el ${shortDate(next.slice(0, 10))}` : `Se puede cambiar cada ${days} días`}</small>`;
  v.innerHTML = `
    <h1 class="h1">Tu perfil</h1>
    <section class="card mt-4 overflow-hidden !p-0">${profileCardHtml(p)}</section>
    <section class="card mt-4 flex flex-wrap items-center gap-3">
      <label class="btn-primary cursor-pointer">Cambiar foto<input data-avatar type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="sr-only" aria-label="Cambiar foto"></label>
      ${ME.avatar_url ? `<button data-noavatar class="btn">Quitar foto</button>` : ""}
      <span class="muted">PNG, JPG, WEBP o GIF animado, hasta 2 MB.</span>
    </section>
    <form data-profile class="card mt-4 grid grid-cols-2 gap-3">
      <label class="field col-span-2">Nombre público<input class="input" name="display_name" required maxlength="60" value="${esc(ME.display_name)}" ${ME.display_name_next_change ? "disabled" : ""}>${hint(ME.display_name_next_change, 14)}</label>
      <label class="field col-span-2">Usuario (@)<input class="input" name="username" required pattern="[a-z0-9_.]{3,30}" autocapitalize="none" value="${esc(ME.username)}" ${ME.username_next_change ? "disabled" : ""}>${hint(ME.username_next_change, 30)}</label>
      <label class="field col-span-2">Estado<input class="input" name="status" maxlength="60" value="${esc(ME.status)}" placeholder="Ej: Sobreviviendo a certámenes"></label>
      <div class="field">Carrera<p class="mt-2 text-sm font-normal">${ME.career ? esc(ME.career) : "—"}</p><small class="block text-xs font-normal text-slate-400">${ME.career ? "Desde Phoenix" : "Se completa al importar de Phoenix"}</small></div>
      <label class="field">Año<select class="input" name="year"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 7].map((y) => `<option value="${y}" ${ME.year === y ? "selected" : ""}>${y}º año</option>`).join("")}</select></label>
      <label class="field col-span-2">Descripción<textarea class="input" name="bio" rows="3" maxlength="160">${esc(ME.bio)}</textarea></label>
      <fieldset class="col-span-2"><legend class="field">Color del banner</legend><div class="mt-2 flex flex-wrap gap-3">${BANNERS.map((c) => `
        <input type="radio" name="banner_color" value="${c}" aria-label="Color ${c}" ${ME.banner_color === c ? "checked" : ""} class="h-8 w-8 cursor-pointer appearance-none rounded-full ring-slate-900 ring-offset-2 checked:ring-2" style="background:${c}">`).join("")}</div></fieldset>
      <button class="btn-primary col-span-2">Guardar perfil</button>
    </form>
    <section class="card mt-4"><h2 class="h2">🔔 Notificaciones</h2><div class="mt-2">${PUSH_CARD[pstate]}</div></section>
    <section class="card mt-4"><h2 class="h2">🔑 Código de recuperación</h2>
      <p class="muted">${ME.has_recovery ? "Ya tienes uno. Si lo perdiste, crea otro: el anterior deja de servir." : "Si olvidas tu contraseña, con este código recuperas tu cuenta. Aún no tienes uno."}</p>
      <button data-recovery class="${ME.has_recovery ? "btn" : "btn-primary"} mt-2">${ME.has_recovery ? "Crear uno nuevo" : "Crear código"}</button></section>
    ${ME.mail_on ? `
    <section data-email-card class="card mt-4"><h2 class="h2">📧 Correo de recuperación</h2>
      <p class="muted">${ME.email ? `Confirmado: <b>${esc(ME.email)}</b>. Si olvidas tu contraseña, ahí te mandamos un enlace para cambiarla.` : "Si olvidas tu contraseña y no tienes tu código, te mandamos un enlace a tu correo para cambiarla."}</p>
      <form data-email class="mt-2 space-y-2">
        <label class="field">${ME.email ? "Cambiar por otro correo" : "Correo"}<input class="input" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="tu@correo.cl"></label>
        <button class="btn-primary">${ME.email ? "Cambiar" : "Verificar"}</button>
        ${ME.email ? `<button type="button" data-email-off class="btn">Quitar correo</button>` : ""}
      </form>
    </section>` : ""}
    ${themeCard()}
    <a href="#semestre" class="btn mt-4 w-full">Semestre, fechas y feriados</a>
    <button data-logout class="mt-6 w-full text-center text-sm text-slate-500">Cerrar sesión</button>`;
  $("[data-profile]", v).onsubmit = async (e) => {
    e.preventDefault();
    const x = formData(e.target);
    ME = await api("PATCH", "/me", { ...x, year: x.year ? Number(x.year) : null });
    toast("Perfil guardado");
    render();
  };
  $("[data-avatar]", v).onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    ME = await api("PUT", "/me/avatar", await squareAvatar(f));
    toast("Foto actualizada");
    render();
  };
  const del = $("[data-noavatar]", v);
  if (del) del.onclick = async () => { await api("DELETE", "/me/avatar"); ME = await api("GET", "/me"); render(); };
  $("[data-logout]", v).onclick = logout;
  $("[data-recovery]", v).onclick = newRecovery;
  const mailForm = $("[data-email]", v), mailOff = $("[data-email-off]", v);
  if (mailForm) mailForm.onsubmit = async (e) => {
    e.preventDefault();
    await api("PUT", "/me/email", formData(mailForm));
    mailForm.reset();
    toast("Te enviamos un enlace a ese correo: ábrelo para confirmarlo (revisa el spam)");
  };
  if (mailOff) mailOff.onclick = async () => { await api("DELETE", "/me/email"); ME = { ...ME, email: null }; render(); };
  bindPush(v);
  bindTheme(v);
}

// ---------- amigos ----------
const person = (u, actions, extra = "") => `
  <li class="flex items-center justify-between gap-2 py-3">
    <button data-profile="${u.id}" class="flex items-center gap-3 text-left">${avatar(u)}
    <div><div class="font-medium leading-tight">${esc(u.display_name)}</div><div class="text-xs text-slate-500">@${esc(u.username)}</div>${extra ? `<div class="text-xs text-indigo-600">${extra}</div>` : ""}</div></button>
    <div class="flex gap-2">${actions}</div></li>`;

async function amigos(v) {
  const [f, sug] = await Promise.all([api("GET", "/friends"), api("GET", "/friends/suggestions")]);
  const common = (n) => (n ? `${n} amigo${n > 1 ? "s" : ""} en común` : "Nuevo en Faltapp");
  v.innerHTML = `
    <h1 class="h1">Amigos</h1>
    <p class="muted">Tu usuario es <b>@${esc(ME.username)}</b>. Compártelo para que te agreguen.</p>
    <form data-add class="mt-4 flex gap-2">
      <input class="input !mt-0" name="username" required placeholder="Usuario de tu amigo" aria-label="Usuario de tu amigo" autocapitalize="none">
      <button class="btn-primary shrink-0">Agregar</button>
    </form>
    ${f.incoming.length ? `<section class="card mt-4"><h2 class="h2">Solicitudes</h2><ul class="divide-y divide-slate-100">${f.incoming.map((u) => person(u, `<button data-accept="${u.id}" class="btn-primary">Aceptar</button><button data-remove="${u.id}" class="btn">Rechazar</button>`)).join("")}</ul></section>` : ""}
    ${!sug.length && !ME.career ? `<p class="mt-4 text-sm text-slate-500">🎓 <a href="#importar" class="font-medium text-indigo-600">Importa desde Phoenix</a> para ver compañeros de tu carrera.</p>` : ""}
    ${sug.length ? `<section class="card mt-4"><h2 class="h2">Personas que quizás conozcas</h2><ul class="divide-y divide-slate-100">${sug.map((u) => person(u, `<button data-suggest="${esc(u.username)}" class="btn-primary">Agregar</button>`, common(u.mutual))).join("")}</ul></section>` : ""}
    <section class="card mt-4"><h2 class="h2">Tus amigos</h2>
      <ul class="divide-y divide-slate-100">${f.friends.map((u) => person(u, `<button data-cal="${u.id}" class="btn">Ver días</button>`)).join("") || `<li class="py-3 text-sm text-slate-400">Todavía no agregas a nadie.</li>`}</ul>
    </section>
    ${f.outgoing.length ? `<section class="card mt-4"><h2 class="h2">Enviadas</h2><ul class="divide-y divide-slate-100">${f.outgoing.map((u) => person(u, `<button data-remove="${u.id}" class="btn">Cancelar</button>`)).join("")}</ul></section>` : ""}`;
  $("[data-add]", v).onsubmit = async (e) => {
    e.preventDefault();
    const r = await api("POST", "/friends", formData(e.target));
    toast(r.status === "accepted" ? "¡Ahora son amigos!" : "Solicitud enviada");
    render();
  };
  $$("[data-suggest]", v).forEach((b) => (b.onclick = async () => {
    const r = await api("POST", "/friends", { username: b.dataset.suggest });
    toast(r.status === "accepted" ? "¡Ahora son amigos!" : "Solicitud enviada");
    render();
  }));
  $$("[data-accept]", v).forEach((b) => (b.onclick = async () => { await api("POST", `/friends/${b.dataset.accept}/accept`); render(); }));
  $$("[data-remove]", v).forEach((b) => (b.onclick = async () => { await api("DELETE", `/friends/${b.dataset.remove}`); render(); }));
  $$("[data-cal]", v).forEach((b) => (b.onclick = () => friendCalendar(f.friends.find((u) => u.id === Number(b.dataset.cal)))));
  $$("[data-profile]", v).forEach((b) => (b.onclick = () => profileCard(Number(b.dataset.profile))));
}

async function friendCalendar(u) {
  const colors = await api("GET", `/friends/${u.id}/calendar?today=${today()}`);
  const days = Object.keys(colors).sort();
  openDialog(`
    <div class="p-5">
      <div class="flex items-start justify-between"><h2 class="h2">Días de ${esc(u.display_name)}</h2><button data-close class="btn h-9 w-9 !p-0" aria-label="Cerrar">&#10005;</button></div>
      ${days.length ? `<div id="fcal" class="mt-3"></div>${legend()}` : `<p class="muted mt-3">Todavía no crea su semestre.</p>`}
      <a href="#propuestas/${u.id}" class="btn-primary mt-4 w-full">Proponer un día para faltar</a>
    </div>`, (d) => {
    if (days.length) calendar($("#fcal", d), "f" + u.id, colors, { start: days[0], end: days.at(-1) }, null);
    $("a", d).addEventListener("click", closeDialog);
  });
}

// ---------- propuestas ----------
const STATUS = { accepted: "Se suma", rejected: "No se suma", pending: "Pendiente" };
async function propuestas(v, arg) {
  const [props, f] = await Promise.all([api("GET", `/proposals?today=${today()}`), api("GET", "/friends")]);
  v.innerHTML = `
    <h1 class="h1">Propuestas</h1>
    <section class="mt-4 space-y-3">${props.map((p) => {
      const mine = p.members.find((m) => m.id === ME.id);
      return `
      <article class="card">
        <div class="flex items-start justify-between gap-2">
          <div><h3 class="font-semibold">${longDate(p.date)}</h3><p class="text-xs text-slate-500">Propuesta de @${esc(p.creator.username)}${p.note ? ` · “${esc(p.note)}”` : ""}</p></div>
          ${p.date < today() ? `<span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">Pasada</span>` : ""}
        </div>
        <ul class="mt-3 space-y-1.5">${p.members.map((m) => `
          <li class="flex items-center justify-between text-sm"><span class="flex items-center gap-2"><span class="h-3 w-3 rounded-full ${COLOR[m.color].dot}" title="${COLOR[m.color].label}"></span>${esc(m.display_name)}</span>
          <span class="text-xs text-slate-500">${COLOR[m.color].label} · ${STATUS[m.status]}</span></li>`).join("")}
        </ul>
        ${mine?.status === "pending" ? `<div class="mt-3 grid grid-cols-2 gap-2"><button data-respond="${p.id}" data-accept="1" class="btn-primary">Me sumo</button><button data-respond="${p.id}" class="btn">No puedo</button></div>` : ""}
        ${p.creator.id === ME.id ? `<button data-del-prop="${p.id}" data-past="${p.date < today() ? 1 : ""}" class="mt-3 w-full text-center text-xs text-red-600">Borrar propuesta</button>` : ""}
      </article>`;
    }).join("") || `<p class="muted text-center">No hay propuestas todavía.</p>`}</section>
    <section class="card mt-4">
      <h2 class="h2">Proponer faltar</h2>
      ${f.friends.length ? `
      <form data-new class="mt-3 space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <label class="field">Fecha<input class="input" name="date" type="date" required min="${today()}"></label>
          <label class="field">Nota<input class="input" name="note" maxlength="200" placeholder="¿Qué harán?"></label>
        </div>
        <fieldset><legend class="field">Invitar</legend><div class="mt-1 flex flex-wrap gap-2">${f.friends.map((u) => `
          <label class="flex items-center gap-2 rounded-full border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50">
          <input type="checkbox" name="u" value="${u.id}" ${String(u.id) === arg ? "checked" : ""} class="accent-indigo-600">${esc(u.display_name)}</label>`).join("")}</div></fieldset>
        <button class="btn-primary w-full">Enviar propuesta</button>
      </form>` : `<p class="muted mt-2">Primero <a href="#amigos" class="font-medium text-indigo-600">agrega amigos</a>.</p>`}
    </section>`;
  const form = $("[data-new]", v);
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const user_ids = $$("input[name=u]:checked", form).map((i) => Number(i.value));
    if (!user_ids.length) { toast("Elige al menos un amigo", true); return; }
    const r = await api("POST", `/proposals?today=${today()}`, { date: form.date.value, note: form.note.value, user_ids });
    r.warnings.forEach((m) => toast("⚠ " + m));
    toast("Propuesta enviada");
    location.hash = "#propuestas";
    render();
  };
  $$("[data-del-prop]", v).forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) {
      b.dataset.sure = 1;
      b.textContent = b.dataset.past ? "¿Seguro? Toca de nuevo" : "¿Seguro? Se avisa a los invitados y se quitan las faltas que marcó. Toca de nuevo";
      return;
    }
    await api("DELETE", `/proposals/${b.dataset.delProp}?today=${today()}`);
    toast("Propuesta borrada");
    render();
  }));
  $$("[data-respond]", v).forEach((b) => (b.onclick = async () => {
    const r = await api("POST", `/proposals/${b.dataset.respond}/respond`, { accept: !!b.dataset.accept });
    r.warnings.forEach((m) => toast("⚠ " + m));
    render();
  }));
}

async function refreshBadge() {
  try {
    const props = await api("GET", `/proposals?today=${today()}`, null, { quiet: true });
    const n = props.filter((p) => p.members.some((m) => m.id === ME.id && m.status === "pending")).length;
    $("#badge").textContent = n;
    $("#badge").classList.toggle("hidden", !n);
  } catch { /* no es crítico */ }
}

// ---------- agenda ----------
// La agenda en el calendario del celular: se suscribe a un enlace .ics secreto y se actualiza sola cada pocas horas
async function calendarDialog(renew = false) {
  const { path } = await api("POST", `/me/calendar${renew ? "?renew=true" : ""}`);
  const url = location.origin + path, webcal = url.replace(/^https?:/, "webcal:");
  openDialog(`
    <div class="p-5">
      <div class="flex items-start justify-between gap-2">
        <div><h2 class="h2">📅 Tu agenda en el celular</h2><p class="muted">Tus pruebas y entregas aparecen solas en el calendario del celular y se actualizan cada pocas horas.</p></div>
        <button data-close class="btn h-9 w-9 shrink-0 !p-0" aria-label="Cerrar">&#10005;</button>
      </div>
      <div class="mt-4 grid gap-2">
        <a data-cal-ios href="${esc(webcal)}" class="btn-primary">iPhone o Mac (Calendario)</a>
        <a href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener" class="btn">Google Calendar (Android)</a>
        <button data-cal-copy class="btn">Copiar enlace</button>
      </div>
      <p class="mt-3 text-xs text-slate-500">En Android, si se abre la app de Google Calendar y no lo agrega, ábrelo en el navegador. El enlace es privado: quien lo tenga ve tu agenda. <button data-cal-renew class="font-medium text-indigo-600 underline">Cambiar enlace</button></p>
    </div>`, (d) => {
    $("[data-cal-copy]", d).onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast("Enlace copiado ✓"); } catch { toast(url); }
    };
    $("[data-cal-renew]", d).onclick = async () => { await calendarDialog(true); toast("Enlace nuevo: el anterior dejó de funcionar. Vuelve a agregarlo en tu calendario"); };
  });
}

async function agenda(v, arg) {
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const full = await api("GET", `/semesters/${sem.id}`);
  const events = (await api("GET", `/semesters/${sem.id}/events`)).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const courseName = (id) => full.courses.find((c) => c.id === id)?.name;
  const item = (e) => `
    <li class="flex items-center gap-3 py-3">
      <div class="w-12 shrink-0 text-center"><div class="text-lg font-bold leading-none">${parse(e.date).getDate()}</div><div class="text-[11px] uppercase text-slate-500">${MONTHS[parse(e.date).getMonth()].slice(0, 3)}</div></div>
      <div class="flex-1"><div class="font-medium leading-tight">${esc(e.title)}</div>
      <div class="text-xs text-slate-500"><span class="${e.kind === "prueba" ? "font-semibold text-red-600" : ""}">${KINDS[e.kind]}</span>${e.course_id ? ` · ${esc(courseName(e.course_id))}` : ""}${e.time ? ` · ${e.time}` : ""}${e.auto ? " · de Phoenix" : ""}</div></div>
      ${e.auto ? "" : `<button data-del="${e.id}" class="btn h-8 w-8 !p-0" aria-label="Borrar ${esc(e.title)}">&#10005;</button>`}</li>`;
  const upcoming = events.filter((e) => e.date >= today()), past = events.filter((e) => e.date < today());
  v.innerHTML = `
    <div class="flex items-end justify-between"><h1 class="h1">Agenda</h1><button data-cal class="text-sm font-medium text-indigo-600">📅 En tu celular</button></div>
    <section class="card mt-4">
      <form class="grid grid-cols-2 gap-3">
        <label class="field">Tipo<select class="input" name="kind">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
        <label class="field">Ramo (opcional)<select class="input" name="course_id"><option value="">—</option>${full.courses.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.kind === "L" ? "Lab" : "Teoría"})</option>`).join("")}</select></label>
        <label class="field col-span-2">Título<input class="input" name="title" required maxlength="120" placeholder="Ej: Certamen 2"></label>
        <label class="field">Fecha<input class="input" name="date" type="date" required value="${/^\d{4}-\d{2}-\d{2}$/.test(arg || "") ? arg : ""}"></label>
        <label class="field">Hora (opcional)<input class="input" name="time" type="time"></label>
        <button class="btn-primary col-span-2">Agregar</button>
      </form>
    </section>
    <section class="card mt-4"><h2 class="h2">Próximos</h2><ul class="divide-y divide-slate-100">${upcoming.map(item).join("") || `<li class="py-3 text-sm text-slate-400">Nada por ahora.</li>`}</ul></section>
    ${past.length ? `<details class="card mt-4"><summary class="cursor-pointer font-semibold">Pasados (${past.length})</summary><ul class="divide-y divide-slate-100 opacity-70">${past.reverse().map(item).join("")}</ul></details>` : ""}`;
  $("[data-cal]", v).onclick = () => calendarDialog();
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const x = formData(e.target);
    await api("POST", `/semesters/${sem.id}/events`, { ...x, course_id: x.course_id ? Number(x.course_id) : null, time: x.time || null });
    toast("Agregado");
    location.hash = "#agenda";
    render();
  };
  $$("[data-del]", v).forEach((b) => (b.onclick = async () => { await api("DELETE", `/events/${b.dataset.del}`); render(); }));
}

// ---------- importar desde Phoenix (ULS) ----------
const PHOENIX = "https://phoenix.cic.userena.cl/modulos/bitacora/alumnos/informacion/fx_informacion_asistencia.php";

const PHOENIX_PAGES = { asistencia: "/modulos/bitacora/alumnos/informacion/fx_informacion_asistencia.php", notas: "/modulos/bitacora/alumnos/informacion/fx_informacion_nota.php",
  carrera: ["/modulos/bitacora/alumnos/informacion/fx_informacion_hoja_vida.php", "Año Ingreso - Carrera"],
  oferta: ["/modulos/bitacora/alumnos/informacion/fx_informacion_ofertas.php", "", true] };

// Corre DENTRO del portal (Phoenix) como marcador, con la sesión iniciada. Solo COPIA las páginas: por cada fila de tabla,
// sus clases y por celda [texto (<br> = salto de línea), clases de la celda y sus íconos, colspan, 1 si trae otra tabla].
// Si la página va con una etiqueta ([dirección, "Etiqueta"]) copia solo esa fila (una celda con su texto): nada más de la página.
// Con un tercer valor true ([dirección, "", true]) además sigue sus enlaces de tabla que envían un formulario (la oferta: un
// detalle por ramo): { rows, titles, follow: [[fila del enlace, filas del detalle]] }. Seguirlos son muchas páginas, así
// que se hace cada 12 h por navegador; entre medio va solo la lista. Los enlaces se siguen en un iframe oculto con la
// página, para que corra el código del portal tal cual; el envío del formulario se intercepta y se hace con fetch.
// Abre Faltapp con eso en el # (no viaja al servidor hasta importar), comprimido ("z" + base64url de deflate) si el
// navegador puede: la oferta son cientos de KB de texto. La lectura la hace Faltapp (READERS): los arreglos
// llegan sin renovar el marcador. Respeta el charset de la página (Phoenix responde en latin-1).
// Sin comentarios // adentro: va en una URL.
async function grabPages(origin, pages) {
  const msg = document.createElement("div");
  msg.textContent = "Trayendo tus faltas y notas…";
  msg.style.cssText = "position:fixed;z-index:2147483647;top:16px;left:50%;transform:translateX(-50%);padding:10px 18px;border-radius:999px;background:#713dff;color:#fff;font:600 15px/1.3 system-ui,sans-serif;box-shadow:0 4px 20px #0004";
  document.body.append(msg);
  const docOf = async (r) => {
    const doc = new DOMParser().parseFromString(new TextDecoder(/charset=([\w-]+)/i.exec(r.headers.get("content-type"))?.[1] || "utf-8").decode(await r.arrayBuffer()), "text/html");
    doc.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
    return doc;
  };
  const rowsOf = (doc) => [...doc.querySelectorAll("tr")].map((tr) => [tr.className, [...tr.children].map((td) => td.querySelector("table") ? ["", "", td.colSpan, 1]
    : [td.textContent.trim(), [td, ...td.querySelectorAll("[class]")].map((e) => e.className).join(" ").trim(), td.colSpan, 0])]);
  const snap = async (url, label, follow) => {
    const doc = await docOf(await fetch(url));
    if (label) {
      const l = [...doc.querySelectorAll("label")].find((x) => x.textContent.trim().startsWith(label));
      return l ? [["", [[(l.closest(".row") || l.parentElement).textContent.replace(/\s+/g, " ").trim(), "", 1, 0]]]] : [];
    }
    if (!follow) return rowsOf(doc);
    const out = { rows: rowsOf(doc), titles: [...doc.querySelectorAll("h1,h2,h3,h4,h5,.card-header")].map((e) => e.textContent.replace(/\s+/g, " ").trim()).filter(Boolean), follow: [] };
    const key = "faltapp:" + url;
    try { if (Date.now() - (+localStorage.getItem(key) || 0) < 12 * 3600e3) return out; } catch (e) { return out; }
    const fr = document.createElement("iframe");
    fr.style.display = "none";
    fr.src = url;
    document.body.append(fr);
    await new Promise((ok) => (fr.onload = ok));
    const w = fr.contentWindow, orig = w.HTMLFormElement.prototype.submit;
    for (const [i, tr] of [...fr.contentDocument.querySelectorAll("tr")].entries()) {
      const a = tr.querySelector("a[onclick]");
      if (!a) continue;
      let sent = null;
      w.HTMLFormElement.prototype.submit = function () { sent = [this.action, this.method, new URLSearchParams(new FormData(this))]; };
      a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
      w.HTMLFormElement.prototype.submit = orig;
      if (!sent) continue;
      msg.textContent = "Trayendo la oferta de ramos… " + (out.follow.length + 1);
      out.follow.push([i, rowsOf(await docOf(await fetch(sent[0], { method: sent[1] || "post", body: sent[2] })))]);
    }
    fr.remove();
    if (out.follow.length) try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
    return out;
  };
  const got = {};
  for (const [k, page] of Object.entries(pages)) got[k] = await snap(...[].concat(page)).catch(() => []);
  msg.remove();
  if (!Object.values(got).some((rows) => (rows.rows || rows).length)) return alert("No encontré tus datos. Inicia sesión y vuelve a tocar el marcador.");
  const data = JSON.stringify({ portal: location.host, pages: got, v: 5 });
  let hash = encodeURIComponent(data);
  try {
    const z = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    let b = "";
    for (const x of z) b += String.fromCharCode(x);
    hash = "z" + btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch (e) {}
  location.href = origin + "/#importar/" + hash;
}

// Lectores por portal: pasan lo que copió el marcador a { asistencia, notas }.
const hasClass = (cell, ...cls) => cls.some((c) => (cell?.[1] || "").split(/\s+/).includes(c));

// Phoenix (ULS). Asistencia: fecha + ✔/✖ por ramo y sección; la ausencia justificada ("−") cuenta como asistencia y se
// muestra aparte. Notas: por sección, cada evaluación ("22-09-2026 1° Prueba Parcial\n33.3%") con su nota (0.0 = sin
// nota) y el peso de teoría/lab ("Promedio Teoría\n60%"). Carrera: "Año Ingreso - Carrera: 2023 - [2534/0010] Ingeniería en Computación".
function readPhoenix({ asistencia: rowsA = [], notas: rowsN = [], carrera: rowsC = [], oferta }) {
  const asistencia = [], notas = [];
  let name = "", dates = [], head = [];
  for (const [cls, cells] of rowsA) {
    const first = cells[0]?.[0] || "", tr = cls.split(/\s+/);
    if (tr.includes("bg-primary")) name = first;
    else if (tr.includes("bg-secondary")) dates = cells.map((c) => c[0].replace(/^(\d\d)-(\d\d)-(\d{4})[\s\S]*/, "$3-$2-$1"));
    else if (/^\[[TL]-\d+\]$/.test(first)) {
      const pick = (...icons) => dates.filter((d, i) => /^\d{4}-/.test(d) && hasClass(cells[i], ...icons));
      asistencia.push({ name, section: first, absent: pick("fa-close", "fa-times"), present: pick("fa-check", "fa-minus"), justified: pick("fa-minus") });
    }
  }
  name = "";
  for (const [, cells] of rowsN) {
    const first = cells[0]?.[0] || "";
    if (cells.length === 1 && cells[0][2] > 1 && !cells[0][3]) name = first;
    else if (first === "Cordinación") head = cells.map((c) => c[0]);
    else if (/^\[[TL]-\d+\]$/.test(first)) {
      const evals = [], shares = {};
      head.forEach((h, i) => {
        const e = h.match(/^(\d\d)-(\d\d)-(\d{4})\s+([^\n]*?)\s*(?:\n\s*([\d.,]+)\s*%)?\s*$/);
        const s = h.match(/^Promedio (Teor|Lab)\D*?([\d.,]+)\s*%$/);
        const g = parseFloat((cells[i]?.[0] || "").replace(",", "."));
        if (e) evals.push({ date: `${e[3]}-${e[2]}-${e[1]}`, name: e[4], weight: parseFloat((e[5] || "0").replace(",", ".")), grade: g >= 1 ? g : null });
        if (s) shares[s[1][0]] = parseFloat(s[2].replace(",", "."));
      });
      notas.push({ name, section: first, evals, shares });
    }
  }
  const carrera = (rowsC[0]?.[1][0]?.[0] || "").match(/\]\s*([^\]]+)$/)?.[1].trim() || null;
  return { asistencia, notas, carrera, oferta: readOferta(oferta) };
}

// Oferta académica: el título dice el semestre ("Ofertas Semestre 1 año 2027, Plan de Estudio [2534 / 0010] …"); cada
// fila de ramo trae [ícono, Nº, Código, Nombre, …] bajo su nivel ("7º Nivel", "EFG: Electivo …"); su detalle trae por
// sección "T 1" | académico | cupos "0/35" | sala-horario, seguida de la fila del académico y de una fila por sala con
// su horario ("Sala : 109M" | "[Lu 16:15-17:45];"). Sin detalles (aún no tocaba seguirlos) no hay oferta que subir.
function readOferta(o) {
  const t = (o?.titles || []).join(" ").match(/Semestre (\d) año (\d{4})/);
  if (!t || !o.follow?.length) return null;
  const level = [];
  let lv = "";
  o.rows.forEach(([, cells], i) => {
    const x = cells[0]?.[0] || "";
    if (cells.length === 1 && cells[0][2] > 1) lv = x.match(/^(\d+º) Nivel/)?.[1] || x.match(/^([A-Z]{2,5}):/)?.[1] || x.split(/[.,]/)[0].slice(0, 40);
    level[i] = lv;
  });
  const courses = o.follow.map(([i, rows]) => {
    const row = o.rows[i]?.[1] || [], sections = [];
    let cur = null;
    for (const [, cells] of rows) {
      const tx = cells.map((c) => c[0].replace(/\s+/g, " ").trim()), m = (tx[0] || "").match(/^([TEL]) ?(\d+)$/);
      if (m) { sections.push(cur = { sec: `${m[1]}-${m[2]}`, blocks: [], room: "", teacher: "", seats: +(tx[2] || "").split("/")[1] || 0, n: 0 }); continue; }
      if (!cur || cells.length !== 2) { cur = null; continue; } // cabecera del tipo siguiente o fin de las secciones
      if (!cur.n++) { cur.teacher = /^No Asignado/.test(tx[0]) ? "" : tx[0]; continue; } // la primera fila es la del académico
      const bl = tx[1].match(/\[(Lu|Ma|Mi|Ju|Vi|Sa) \d\d:\d\d-\d\d:\d\d\]/g) || [];
      cur.blocks.push(...bl.map((b) => b.slice(1, -1)));
      cur.room ||= /por Definir|Sin Definir/i.test(tx[0]) ? "" : (tx[0].split(":")[1] || "").trim();
    }
    return { level: level[i] || "", code: (row[2]?.[0] || "").trim(), name: (row[3]?.[0] || "").trim(), sections: sections.map(({ n, ...x }) => x) };
  }).filter((c) => c.code && c.name && c.sections.length);
  return courses.length ? { term: `${t[1]}-${t[2]}`, courses } : null;
}
const READERS = { "phoenix.cic.userena.cl": readPhoenix };

// "Progr. Avanzada" ≈ "Programación Avanzada": proporción de palabras donde una es el inicio de la otra
const words = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) || [];
function similar(a, b) {
  const x = words(a), y = words(b);
  return x.filter((w) => y.some((z) => z.startsWith(w) || w.startsWith(z))).length / Math.max(x.length, y.length, 1);
}

const DEVICE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "iphone"
  : /Android/.test(navigator.userAgent) ? "android" : "pc";
const step = (n, html) => `<li class="flex gap-3"><span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-sm font-bold text-white">${n}</span><div class="pt-0.5 text-sm leading-relaxed">${html}</div></li>`;
const steps = (title, list) => `<h3 class="mt-5 font-semibold text-slate-900">${title}</h3><ol class="mt-3 space-y-4">${list.map((h, i) => step(i + 1, h)).join("")}</ol>`;
const COPY = `<button data-copy class="btn-primary mt-2">Copiar código</button>`;
const GO_PHOENIX = `<a href="${PHOENIX}" target="_blank" rel="noopener" class="btn mt-2">Abrir Phoenix</a>`;
const IN_PHOENIX = "Entra a Phoenix con tu cuenta (sirve cualquier página de Phoenix).";
const CONFIRM = "Se abre Faltapp con tus faltas y tus notas. La primera vez revisa que cada ramo esté bien elegido y toca <b>Importar</b>; las siguientes se importa solo. ¡Listo!";

function importHelp(v) {
  const bm = "javascript:" + encodeURIComponent(`void (${grabPages})(${JSON.stringify(location.origin)}, ${JSON.stringify(PHOENIX_PAGES)})`);
  const guides = {
    pc: steps("Primera vez: guarda el botón", [
      "Muestra la barra de marcadores de tu navegador: presiona <b>Ctrl + Shift + B</b> (en Mac: <b>Cmd + Shift + B</b>). Aparece una barra debajo de la dirección.",
      `Mantén apretado este botón con el mouse, arrástralo hasta esa barra y suéltalo ahí:<br><a data-bm href="${esc(bm)}" class="btn-primary mt-2">⤓ Importar a Faltapp</a>
      <p class="mt-3 text-xs text-slate-500">¿No te deja arrastrarlo? Haz clic derecho en la barra → <b>Agregar página</b> (o <b>Agregar marcador</b>). Como nombre escribe <b>Faltapp</b> y en la dirección (URL) pega el código que copias aquí:</p>${COPY}`,
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `${IN_PHOENIX}<br>${GO_PHOENIX}`,
      "Haz clic en <b>Importar a Faltapp</b> en la barra de marcadores.",
      CONFIRM,
    ]),
    android: steps("Primera vez: guarda el botón (en Chrome)", [
      `Toca este botón para copiar el código:<br>${COPY}`,
      "En Chrome toca los <b>tres puntos ⋮</b> (arriba a la derecha) y luego la <b>estrella ☆</b>. Abajo aparece el aviso “Se agregó a favoritos”: toca <b>Editar</b>.<br><span class=\"text-xs text-slate-500\">Si el aviso se fue: ⋮ → Favoritos → toca ⋮ al lado del favorito → Editar.</span>",
      "En <b>Nombre</b> escribe <b>Faltapp</b>. En <b>URL</b> borra todo, mantén el dedo presionado y toca <b>Pegar</b>. Vuelve atrás con la flecha ←: se guarda solo.",
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `En Chrome, ${IN_PHOENIX.charAt(0).toLowerCase() + IN_PHOENIX.slice(1)}<br>${GO_PHOENIX}`,
      "Toca la barra de direcciones (donde va la página web), escribe <b>Faltapp</b> y toca el favorito con la estrella ☆ que aparece en la lista.<br><span class=\"text-xs text-slate-500\">Ojo: tiene que ser escribiéndolo en la barra. Si lo abres desde la lista de favoritos no funciona.</span>",
      CONFIRM,
    ]),
    iphone: steps("Primera vez: guarda el botón (en Safari)", [
      `Toca este botón para copiar el código:<br>${COPY}`,
      "Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba) → <b>Agregar marcador</b> → <b>Guardar</b>.",
      "Toca el ícono de <b>marcadores</b> (el libro abierto) → <b>Editar</b> (abajo a la derecha) → toca el marcador que acabas de guardar.",
      "Cambia el nombre por <b>Faltapp</b>. Toca la dirección de abajo, bórrala completa, mantén el dedo presionado y toca <b>Pegar</b>. Toca <b>OK</b>.",
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `En Safari, ${IN_PHOENIX.charAt(0).toLowerCase() + IN_PHOENIX.slice(1)}<br>${GO_PHOENIX}`,
      "Toca la barra de direcciones (donde va la página web), escribe <b>Faltapp</b> y toca el marcador que aparece en la lista.",
      CONFIRM,
    ]),
  };
  const tabs = { pc: "PC", android: "Android", iphone: "iPhone" };
  v.innerHTML = `
    <h1 class="h1">Importar desde Phoenix</h1>
    <p class="muted">Trae tus faltas y tus notas del registro oficial de la ULS sin anotarlas una por una. La primera vez guardas un botón en tu navegador (toma 1 minuto) y después basta con tocarlo estando en Phoenix.</p>
    <p class="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-900">¿Guardaste el botón antes del 23 de diciembre? Bórralo y guárdalo de nuevo: el nuevo también trae la oferta de ramos del próximo semestre, para armar tu horario.</p>
    <section class="card mt-4">
      <p class="text-sm font-medium text-slate-600">¿Desde dónde lo vas a usar?</p>
      <div class="mt-2 grid grid-cols-3 gap-2">${Object.entries(tabs).map(([k, n]) => `
        <button data-dev="${k}" aria-pressed="${k === DEVICE}" class="btn aria-pressed:border-indigo-600 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700">${n}</button>`).join("")}</div>
      ${Object.entries(guides).map(([k, html]) => `<div data-guide="${k}" class="${k === DEVICE ? "" : "hidden"}">${html}</div>`).join("")}
    </section>
    <details class="card mt-4">
      <summary class="cursor-pointer font-semibold">¿No funciona?</summary>
      <ul class="mt-3 list-disc space-y-2 pl-5 text-sm">
        <li>Tócalo estando en Phoenix con tu sesión iniciada (si se te cerró, vuelve a entrar).</li>
        <li>Si no pasa nada, el código no quedó pegado completo: repite el paso de pegar. Debe empezar con <b>javascript:</b></li>
        <li>En celular usa <b>Chrome</b> (Android) o <b>Safari</b> (iPhone). En otros navegadores puede no funcionar.</li>
        <li>Si Faltapp cambió de dirección, borra el botón y guárdalo de nuevo.</li>
        <li>¿Se importó a un ramo equivocado? <button data-forget class="font-medium text-indigo-600 underline">Volver a elegir los ramos</button> y vuelve a tocar el marcador.</li>
      </ul>
      <label class="field mt-3">Código del botón (por si el botón Copiar no funciona)<textarea readonly rows="3" class="input font-mono text-xs">${esc(bm)}</textarea></label>
    </details>
    <p class="muted mt-4 text-center">¿Prefieres no hacerlo? En <a href="#inicio" class="font-medium text-indigo-600">Inicio</a> marcas tus faltas con un toque.</p>`;
  $$("[data-dev]", v).forEach((b) => (b.onclick = () => {
    $$("[data-dev]", v).forEach((x) => x.setAttribute("aria-pressed", x === b));
    $$("[data-guide]", v).forEach((g) => g.classList.toggle("hidden", g.dataset.guide !== b.dataset.dev));
  }));
  $("[data-forget]", v).onclick = () => { try { localStorage.removeItem(PMAP); } catch { /* sin storage */ } toast("La próxima vez te pregunto a qué ramo va cada uno"); };
  $("[data-bm]", v).onclick = (e) => { e.preventDefault(); toast("Arrástralo a la barra de marcadores: se usa estando en Phoenix"); };
  $$("[data-copy]", v).forEach((b) => (b.onclick = async () => {
    try { await navigator.clipboard.writeText(bm); toast("Código copiado ✓"); } catch {
      $("details", v).open = true; $("textarea", v).select(); toast("No se pudo copiar: mantén presionado el código de abajo y cópialo", true);
    }
  }));
}

// Emparejamiento Phoenix → ramo que confirmaste: si todo lo que trae Phoenix ya está emparejado, se importa sin preguntar.
// shortcut: vive en este navegador (en otro se revisa una vez); pasarlo al servidor si molesta.
const PMAP = "phoenix-map";
const pmap = () => { try { return JSON.parse(localStorage.getItem(PMAP)) || {}; } catch { return {}; } };

// "z…": base64url de deflate (marcador y extensión nuevos); si no, el JSON tal cual en el enlace
async function unpack(arg) {
  if (!arg.startsWith("z")) return JSON.parse(decodeURIComponent(arg));
  const bin = atob(arg.slice(1).replace(/-/g, "+").replace(/_/g, "/"));
  const z = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
}

async function importar(v, arg) {
  let d = null;
  try { d = arg && await unpack(arg); } catch { toast("No pude leer los datos de Phoenix: vuelve a tocar el marcador", true); }
  if (Array.isArray(d)) d = d.every((r) => Array.isArray(r.evals)) ? { notas: d } : { asistencia: d }; // marcadores antiguos: una sola página
  const stale = d && !d.pages, portal = d?.pages && d.portal; // stale: los marcadores que leían dentro de Phoenix
  if (portal) d = READERS[portal]?.(d.pages);
  if (d?.carrera && d.carrera !== ME.career) ME = await api("PUT", "/me/career", { career: d.carrera }).catch(() => ME);
  // la oferta del próximo semestre queda para toda la carrera (la sube quien sea que importe con los detalles)
  if (d?.oferta && ME.career) await api("PUT", "/offers", { portal, ...d.oferta }, { quiet: true }).catch(() => {});
  const asis = (d?.asistencia || []).filter((r) => Array.isArray(r.absent) && Array.isArray(r.present));
  const ph = Object.values((d?.notas || []).filter((r) => Array.isArray(r.evals)).reduce((m, r) => ((m[r.name] ||= []).push(r), m), {}));
  if (!asis.length && !ph.length) { if (d?.oferta && ME.career) { location.hash = "#armar"; return; } return importHelp(v); }
  if (stale) toast("Tu marcador de Phoenix está desactualizado: bórralo y vuelve a guardarlo desde Importar (el nuevo ya no hay que renovarlo)", true);
  else if (portal && !d.carrera && !ME.career) toast("Para traer tu carrera, vuelve a guardar el marcador desde Importar", true);
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const { courses } = await api("GET", `/semesters/${sem.id}`);
  const gs = asignaturas(courses), map = pmap();
  const top = (list, name) => list.map((x) => [similar(x[1], name), x]).sort((a, b) => b[0] - a[0]).find(([n]) => n > 0.5)?.[1][0];
  const rowsA = asis.map((r) => {
    const opts = courses.map((c) => [String(c.id), `${c.name} (${c.kind === "L" ? "Lab" : "Teoría"})`]);
    return { r, opts, key: `A|${r.name}|${r.section}`, best: top(courses.filter((c) => c.kind === r.section[1]).map((c) => [String(c.id), c.name]), r.name) };
  });
  const rowsN = ph.map((rs) => {
    const opts = gs.map((g) => [String(g.anchor.id), g.name]);
    return { rs, opts, key: `N|${rs[0].name}`, best: top(opts, rs[0].name) };
  });
  const rows = [...rowsA, ...rowsN], known = (x) => map[x.key] === "" || x.opts.some(([id]) => id === map[x.key]);

  const run = async (pick) => {
    const items = rowsA.filter(pick).map((x) => ({ course_id: Number(pick(x)), absent: x.r.absent, present: x.r.present, justified: x.r.justified }));
    const marks = rowsN.filter(pick);
    if (!items.length && !marks.length) { toast("Elige al menos un ramo", true); return; }
    if (items.length) {
      const r = await api("POST", "/absences/import", { items });
      toast(`Faltas: ${r.added} nueva${r.added === 1 ? "" : "s"}${r.removed ? `, ${r.removed} corregida${r.removed === 1 ? "" : "s"}` : ""}`);
      if (r.makeups.length) toast(`Recuperaciones: ${r.makeups.map((x) => `${x.course} del ${shortDate(x.original)} al ${shortDate(x.date)}`).join(", ")}`);
      if (r.skipped.length) toast(`No calzan con tu horario: ${r.skipped.map((x) => `${x.course} ${shortDate(x.date)}`).join(", ")}`, true);
    }
    for (const x of marks) {
      const c = courses.find((c) => c.id === Number(pick(x)));
      const old = new Map((c.grades?.items || []).map((i) => [`${i.kind}|${i.name}`, i]));
      // manda Phoenix; si Phoenix aún dice 0%, se respeta el % que anotaste a mano
      const { shares, items: its } = phoenixItems(x.rs);
      await api("PUT", `/courses/${c.id}/grades`, { meta: c.grades?.meta ?? 4, shares,
        items: its.map((i) => (i.weight ? i : { ...i, weight: old.get(`${i.kind}|${i.name}`)?.weight ?? 0 })) });
    }
    if (marks.length) toast(`Notas: ${marks.length} ramo${marks.length === 1 ? "" : "s"} al día`);
    location.hash = items.length ? "#inicio" : "#notas";
  };
  if (rows.every(known) && rows.some((x) => map[x.key])) return run((x) => map[x.key]);
  document.title = "Elige tus ramos · Faltapp"; // la extensión de Chrome ve que hay que elegir y muestra la pestaña

  const li = (x, i, title, sub) => `
      <li class="py-3">
        <div class="font-medium leading-tight">${title}</div>
        <div class="text-xs ${sub[1] ? "text-red-600" : "text-slate-500"}">${sub[0]}</div>
        <select class="input" data-row="${i}" aria-label="${esc(x.r ? `${x.r.name} ${x.r.section}` : x.rs[0].name)}"><option value="">No importar</option>${x.opts.map(([id, n]) => `
          <option value="${id}" ${(known(x) ? map[x.key] : x.best) === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
      </li>`;
  const list = (title, html) => html && `${rowsA.length && rowsN.length ? `<h2 class="h2 mt-5">${title}</h2>` : ""}<ul class="card mt-2 divide-y divide-fg/10 !py-0">${html}</ul>`;
  v.innerHTML = `
    <h1 class="h1">Importar desde Phoenix</h1>
    <p class="muted">Revisa a qué ramo corresponde cada uno. La próxima vez se importa directo, sin preguntar.</p>
    ${list("Faltas", rowsA.map((x, i) => li(x, i, `${esc(x.r.name)} <span class="text-xs text-slate-500">${esc(x.r.section)}</span>`,
      [x.r.absent.length ? `Faltas: ${esc(x.r.absent.map(shortDate).join(", "))} · ${x.r.present.length} asistencia${x.r.present.length === 1 ? "" : "s"}` : `Sin faltas · ${x.r.present.length} asistencia${x.r.present.length === 1 ? "" : "s"}`, x.r.absent.length])).join(""))}
    ${list("Notas", rowsN.map((x, i) => {
      const its = phoenixItems(x.rs).items, con = its.filter((e) => e.grade != null);
      return li(x, rowsA.length + i, esc(x.rs[0].name), [`${its.length} evaluacion${its.length === 1 ? "" : "es"} · ${con.length ? `notas: ${con.map((e) => nota(e.grade)).join(", ")}` : "sin notas aún"}`]);
    }).join(""))}
    <button data-import class="btn-primary mt-4 w-full">Importar</button>`;
  $("[data-import]", v).onclick = async () => {
    const pick = Object.fromEntries($$("select[data-row]", v).map((s) => [rows[s.dataset.row].key, s.value]));
    try { localStorage.setItem(PMAP, JSON.stringify({ ...map, ...pick })); } catch { /* sin storage: se vuelve a preguntar */ }
    await run((x) => pick[x.key]);
  };
}

// ---------- notificaciones ----------
const PUSH_OK = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const STANDALONE = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const b64ToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

// on | off | denied | ios (iPhone sin instalar: Apple solo permite avisos a apps agregadas al inicio) | no
async function pushState() {
  if (!PUSH_OK) return DEVICE === "iphone" && !STANDALONE ? "ios" : "no";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

async function enablePush() {
  try {
    if ((await Notification.requestPermission()) !== "granted") { toast("Sin permiso no podemos avisarte. Puedes activarlas después en tu perfil.", true); return; }
    const reg = await navigator.serviceWorker.ready;
    const { key } = await api("GET", "/push/key");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    await api("POST", "/push/subscribe", sub.toJSON());
    await api("POST", "/push/test");
    toast("🔔 Notificaciones activadas");
  } catch (e) {
    console.warn(e);
    toast("No se pudieron activar en este navegador. Prueba con Chrome (o Safari en iPhone).", true);
  }
  render();
}

async function disablePush() {
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (sub) {
    await api("DELETE", "/push/subscribe", { endpoint: sub.endpoint }, { quiet: true }).catch(() => {});
    await sub.unsubscribe();
  }
  toast("Notificaciones desactivadas en este dispositivo");
  render();
}

// Si el dispositivo ya tenía permiso, lo vuelve a asociar a la cuenta con la que se entró
let pushSynced = false;
async function syncPush() {
  if (pushSynced || !PUSH_OK || Notification.permission !== "granted") return;
  pushSynced = true;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  // request y no api: no cambia ningún dato guardado, así que no los pone en duda
  if (sub) await request("POST", "/push/subscribe", sub.toJSON(), { quiet: true }).catch(() => {});
}

const PUSH_CARD = {
  on: `<p class="text-sm">✅ Activadas en este dispositivo.</p>
    <div class="mt-3 flex flex-wrap gap-2"><button data-push-test class="btn">Enviar una de prueba</button><button data-push-off class="btn">Desactivar</button></div>`,
  off: `<p class="muted">Te avisamos de pruebas, de cuando te quedan pocas faltas y de tus amigos, y cada tarde con clases te preguntamos si faltaste.</p>
    <button data-push-on class="btn-primary mt-3">Activar notificaciones</button>`,
  denied: `<p class="text-sm text-red-600">Las bloqueaste para Faltapp. Para activarlas: toca el candado 🔒 junto a la dirección → <b>Notificaciones</b> → <b>Permitir</b>, y recarga la página.</p>`,
  ios: `<p class="text-sm">En iPhone los avisos solo funcionan si agregas Faltapp a tu pantalla de inicio:</p>
    <ol class="mt-2 list-decimal space-y-1 pl-5 text-sm"><li>En Safari toca <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
    <li>Toca <b>Agregar a inicio</b> y luego <b>Agregar</b>.</li><li>Abre Faltapp desde el ícono nuevo, inicia sesión y vuelve aquí para activarlas.</li></ol>`,
  no: `<p class="muted">Este navegador no permite notificaciones. Prueba con Chrome (o Safari en iPhone).</p>`,
};
const bindPush = (v) => {
  $$("[data-push-on]", v).forEach((b) => (b.onclick = enablePush));
  const off = $("[data-push-off]", v), test = $("[data-push-test]", v);
  if (off) off.onclick = disablePush;
  if (test) test.onclick = async () => { await api("POST", "/push/test"); toast("Enviada: debería llegarte en unos segundos"); };
};

// ---------- apariencia ----------
// Automático sigue el modo claro/oscuro del dispositivo; Claro u Oscuro quedan guardados en este dispositivo
const THEMES = { auto: "Automático", light: "Claro", dark: "Oscuro" };
const DARK_OS = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const t = store.get("theme");
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  $('meta[name="theme-color"]').content = (t || (DARK_OS.matches ? "dark" : "light")) === "dark" ? "#0a0118" : "#f6f4fb";
}
DARK_OS.addEventListener("change", applyTheme);
applyTheme();
const themeCard = () => {
  const cur = store.get("theme") || "auto";
  return `
    <section class="card mt-4"><h2 class="h2">🌗 Apariencia</h2>
      <div class="mt-3 grid grid-cols-3 rounded-full border border-fg/10 bg-surface p-1 text-sm font-medium">${Object.entries(THEMES).map(([k, l]) => `
        <button data-theme-pick="${k}" aria-pressed="${cur === k}" class="rounded-full py-2 ${cur === k ? "bg-indigo-500 text-white" : ""}">${l}</button>`).join("")}</div>
      <p class="muted mt-2">Automático usa el modo claro u oscuro de tu dispositivo.</p>
    </section>`;
};
const bindTheme = (v) => $$("[data-theme-pick]", v).forEach((b) => (b.onclick = () => {
  const pick = () => {
    store.set("theme", b.dataset.themePick === "auto" ? null : b.dataset.themePick);
    applyTheme();
    $$("[data-theme-pick]", v).forEach((x) => {
      x.setAttribute("aria-pressed", x === b);
      x.classList.toggle("bg-indigo-500", x === b);
      x.classList.toggle("text-white", x === b);
    });
  };
  // cambio con fundido suave donde el navegador lo permite
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(pick);
  else pick();
}));

// ---------- próximo semestre: combinaciones de secciones (sin topes, salvo los ramos que cada uno deja chocar) ----------
const ABR = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa"];
const aMin = (h) => { const [a, b] = h.split(":"); return a * 60 + +b; };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const choque = (a, b) => a.some((x) => b.some((y) => x.d === y.d && x.i < y.f && y.i < x.f));
const ULS_BLOQUES = [[480, 570], [585, 675], [690, 780], [870, 960], [975, 1065], [1080, 1170]]; // una ventana es uno libre entre dos clases
const TIPO = { T: "Teoría", E: "Ejercicio", L: "Laboratorio" };
const nivel = (lv) => /^\d+º$/.test(lv) ? `${lv} nivel` : /^Asignatura obligatoria/.test(lv) ? "Obligatoria"
  : ({ EFG: "Electivos de formación general", EFP: "Electivos profesionales", TIT: "Titulación" }[lv] || lv || "Otros");
const semestreDe = (term) => `${term[0] === "1" ? "Primer" : "Segundo"} semestre ${term.slice(2)}`;

// cada ramo marcado aporta un grupo por tipo de sección (T, E, L): se toma exactamente una sección de cada grupo
function grupos(courses, sel) {
  return courses.filter((c) => sel.includes(c.code)).flatMap((c) => "TEL".split("").map((t) => ({ c, t,
    secs: c.sections.filter((x) => x.sec[0] === t).map((x) => ({ ...x, id: `${c.code}:${x.sec}`, course: c,
      bl: x.blocks.map((b) => { const [d, r] = b.split(" "), [i, f] = r.split("-"); return { d: ABR.indexOf(d), i: aMin(i), f: aMin(f) }; }) })) })))
    .filter((g) => g.secs.length);
}

// todas las combinaciones sin topes: se corta una rama apenas una sección choca con lo ya elegido, salvo que uno de los
// dos ramos sea de los que la persona dejó chocar (nunca la teoría con el laboratorio del mismo ramo)
function combinar(gs, puede = new Set(), tope = 5000) {
  const out = [], elegidas = [];
  const paso = (k) => {
    if (out.length >= tope) return;
    if (k === gs.length) { out.push([...elegidas]); return; }
    for (const x of gs[k].secs) {
      if (elegidas.some((e) => choque(e.bl, x.bl) && (e.course === x.course || !(puede.has(e.course.code) || puede.has(x.course.code))))) continue;
      elegidas.push(x);
      paso(k + 1);
      elegidas.pop();
    }
  };
  if (gs.length) paso(0);
  return out;
}

function metricas(combo) {
  const dias = {};
  for (const x of combo) for (const b of x.bl) (dias[b.d] ||= []).push(b);
  let ventanas = 0, entrada = 24 * 60, salida = 0;
  for (const bs of Object.values(dias)) {
    const ini = Math.min(...bs.map((b) => b.i)), fin = Math.max(...bs.map((b) => b.f));
    entrada = Math.min(entrada, ini);
    salida = Math.max(salida, fin);
    ventanas += ULS_BLOQUES.filter(([i, f]) => i >= ini && f <= fin && !bs.some((b) => b.i < f && i < b.f)).length;
  }
  const topes = combo.reduce((n, x, i) => n + combo.slice(i + 1).reduce((m, y) => m + x.bl.filter((a) => y.bl.some((b) => a.d === b.d && a.i < b.f && b.i < a.f)).length, 0), 0);
  return { dias: Object.keys(dias).length, ventanas, entrada, salida, topes };
}

const ORDEN = {
  amigos: [(a, b) => b.k - a.k || a.m.ventanas - b.m.ventanas || a.m.dias - b.m.dias, "Con más amigos"],
  ventanas: [(a, b) => a.m.ventanas - b.m.ventanas || a.m.dias - b.m.dias || b.m.entrada - a.m.entrada, "Menos ventanas"],
  dias: [(a, b) => a.m.dias - b.m.dias || a.m.ventanas - b.m.ventanas, "Menos días"],
  entrar: [(a, b) => b.m.entrada - a.m.entrada || a.m.ventanas - b.m.ventanas, "Entrar más tarde"],
  salir: [(a, b) => a.m.salida - b.m.salida || a.m.ventanas - b.m.ventanas, "Salir más temprano"],
  topes: [(a, b) => a.m.topes - b.m.topes || a.m.ventanas - b.m.ventanas || a.m.dias - b.m.dias, "Menos topes"],
};

function grillaSemana(combo, quien) {
  const sab = combo.some((x) => x.bl.some((b) => b.d === 5)), dias = sab ? 6 : 5, ini = 480, fin = 1215, k = 0.82;
  const horas = Array.from({ length: 13 }, (_, i) => (8 + i) * 60);
  const col = (inner) => `<div class="relative border-l border-fg/10" style="height:${(fin - ini) * k}px">${inner}</div>`;
  const lineas = horas.map((m) => `<div class="absolute inset-x-0 border-t border-dashed border-fg/10" style="top:${(m - ini) * k}px"></div>`).join("");
  const iniciales = (u) => u.display_name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return `<div class="grid min-w-[540px] overflow-hidden rounded-2xl border border-fg/10" style="grid-template-columns:44px repeat(${dias},minmax(0,1fr))">
    <div></div>${DAYS.slice(0, dias).map((d) => `<div class="border-b border-fg/10 py-1.5 text-center text-xs font-semibold">${d}</div>`).join("")}
    ${col(horas.map((m) => `<span class="absolute right-1 -translate-y-1/2 text-[11px] text-slate-500" style="top:${Math.max(8, (m - ini) * k)}px">${hhmm(m)}</span>`).join(""))}
    ${DAYS.slice(0, dias).map((_, d) => {
      const del = combo.flatMap((x) => x.bl.filter((b) => b.d === d).map((b) => ({ x, b })));
      return col(lineas + del.map(({ x, b }) => {
        // los que se pisan van lado a lado; shortcut: carriles por grupo de choque, una cadena de 3+ topes puede montarse un poco
        const pisa = del.filter((o) => o.b.i < b.f && b.i < o.b.f), n = pisa.length, j = pisa.findIndex((o) => o.b === b);
        const amigos = quien(x.id), t = x.sec[0], otros = pisa.filter((o) => o.b !== b).map((o) => o.x.course.name);
        return `<div data-bloque="${esc(x.id)}" ${n > 1 ? "data-tope" : ""} class="absolute overflow-hidden rounded-lg border px-1.5 py-1 text-[11px] leading-tight ${amigos.length ? "pr-6" : ""} ${n > 1 ? "border-2 border-rose-500" : ""} ${t === "L" ? "border-amber-200 bg-amber-50" : t === "E" ? "border-sky-200 bg-sky-50" : "border-indigo-200 bg-indigo-50"}" style="top:${(b.i - ini) * k}px;height:${(b.f - b.i) * k - 2}px;left:calc(${(100 * j) / n}% + 2px);width:calc(${100 / n}% - 4px)" title="${esc(`${x.course.name} ${x.sec} · ${hhmm(b.i)}-${hhmm(b.f)}${x.room ? " · " + x.room : ""}${otros.length ? " · tope con " + otros.join(", ") : ""}${amigos.length ? " · con " + amigos.map((u) => u.display_name).join(", ") : ""}`)}">
        <b class="line-clamp-2 font-semibold">${esc(x.course.name)}</b><span class="text-slate-500">${esc(x.sec)}${x.room ? " · " + esc(x.room) : ""}</span>
        ${amigos.length ? `<span class="absolute right-0.5 top-0.5 flex flex-col gap-0.5">${amigos.map((u) => `<span class="grid h-4 min-w-4 place-items-center rounded-full bg-indigo-500 px-1 text-[9px] font-bold text-white">${esc(iniciales(u))}</span>`).join("")}</span>` : ""}
      </div>`;
      }).join(""));
    }).join("")}
  </div>`;
}

async function armar(v) {
  const { offer, plan, friends } = await api("GET", "/offers/current");
  if (!offer) {
    v.innerHTML = `
      <h1 class="h1">Próximo semestre</h1>
      <section class="card mt-4 space-y-2">
        <p>Aquí armas tu horario con la oferta académica de Phoenix: todas las combinaciones de secciones que no chocan, y en cuáles coincides con tus amigos.</p>
        <p class="muted">${ME.career ? "Todavía nadie de tu carrera trajo la oferta. Llega sola cuando alguien importa desde Phoenix con la extensión o con el marcador (si tu marcador es antiguo, vuelve a guardarlo desde Importar)." : "Primero importa desde Phoenix: así sabemos tu carrera y traemos su oferta."}</p>
        <a href="#importar" class="btn-primary">Importar de Phoenix</a>
      </section>`;
    return;
  }
  const key = `armar:${offer.id}`;
  let st = { sel: plan?.courses || [], choca: [], orden: friends.length ? "amigos" : "ventanas", idx: 0 };
  try { Object.assign(st, JSON.parse(localStorage.getItem(key) || "null") || {}); } catch { /* sin storage */ }
  st.sel = st.sel.filter((c) => offer.courses.some((x) => x.code === c));
  let saved = plan?.sections.slice().sort().join() || "";
  const guardar = () => { try { localStorage.setItem(key, JSON.stringify(st)); } catch { /* sin storage */ } };
  const quien = (id) => friends.filter((f) => f.sections.includes(id));
  const porNivel = offer.courses.reduce((m, c) => ((m[c.level] ||= []).push(c), m), {});

  v.innerHTML = `
    <h1 class="h1">Próximo semestre</h1>
    <p class="muted">${esc(semestreDe(offer.term))} · oferta de Phoenix del ${shortDate(String(offer.updated_at).slice(0, 10))}. Marca solo los ramos que vas a tomar: aparecen todas las combinaciones de secciones sin topes, con una teoría, un laboratorio y un ejercicio por ramo. Si vas a tomar un ramo aunque choque con otro, márcale «Puede chocar».</p>
    <div class="mt-4 grid gap-4">
      <section class="card !py-2" aria-label="Ramos de la oferta">${Object.entries(porNivel).map(([lv, cs]) => `
        <details class="border-b border-fg/10 last:border-0" data-nivel="${esc(lv)}" ${cs.some((c) => st.sel.includes(c.code)) || (!st.sel.length && /º$/.test(lv)) ? "open" : ""}>
          <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">${esc(nivel(lv))}<span class="ml-auto text-xs font-normal text-slate-500" data-cuenta></span></summary>
          ${cs.map((c) => `<div class="flex items-start gap-2 py-1.5"><label class="flex flex-1 cursor-pointer items-start gap-2.5 text-sm"><input type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600" data-ramo="${esc(c.code)}" ${st.sel.includes(c.code) ? "checked" : ""}>
            <span>${esc(c.name)}<span class="block text-xs text-slate-500">${c.sections.map((x) => esc(x.sec)).join(" · ")}</span></span></label>
            <label class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-fg/10 px-2.5 py-1 text-xs ${st.sel.includes(c.code) ? "" : "hidden"}" data-choca-de="${esc(c.code)}"><input type="checkbox" class="accent-rose-600" data-choca="${esc(c.code)}" ${st.choca.includes(c.code) ? "checked" : ""}>Puede chocar</label></div>`).join("")}
        </details>`).join("")}
      </section>
      <section class="min-w-0" data-resultado aria-live="polite"></section>
    </div>`;

  const cuentas = () => $$("[data-nivel]", v).forEach((d) => {
    const n = $$("[data-ramo]:checked", d).length;
    $("[data-cuenta]", d).textContent = n ? `${n} marcado${n > 1 ? "s" : ""}` : "";
  });
  const pintar = () => {
    const gs = grupos(offer.courses, st.sel), out = $("[data-resultado]", v);
    const combos = combinar(gs, new Set(st.choca.filter((x) => st.sel.includes(x)))).map((c) => ({ c, m: metricas(c), k: c.reduce((n, x) => n + quien(x.id).length, 0), id: c.map((x) => x.id).sort().join() }));
    combos.sort((ORDEN[st.orden] || ORDEN.ventanas)[0]);
    st.idx = Math.min(st.idx, Math.max(0, combos.length - 1));
    guardar();
    if (!st.sel.length) { out.innerHTML = `<div class="card text-center text-slate-500">Marca tus ramos y aquí aparece tu semana.</div>`; return; }
    if (!combos.length) {
      const topes = gs.flatMap((a, i) => gs.slice(i + 1).filter((b) => b.c !== a.c && a.secs.every((x) => b.secs.every((y) => choque(x.bl, y.bl)))).map((b) => [a, b]));
      out.innerHTML = `<div class="card"><h2 class="h2">Ningún horario calza</h2><p class="muted mt-1">${topes.length ? "Estos ramos chocan en todas sus secciones:" : "Chocan entre varios a la vez: prueba quitando uno."} Si igual vas a tomar los dos, márcale «Puede chocar» a uno.</p>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">${topes.map(([a, b]) => `<li>${esc(a.c.name)} (${TIPO[a.t]}) con ${esc(b.c.name)} (${TIPO[b.t]})</li>`).join("")}</ul></div>`;
      return;
    }
    const { c, m, k, id } = combos[st.idx], mia = id === saved;
    const conTopes = combos.some((o) => o.m.topes);
    const varios = new Set(gs.filter((g) => g.secs.length > 1).map((g) => g.c.code + g.t));
    out.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div><h2 class="font-display text-2xl font-bold" data-cuantos>${combos.length}${combos.length >= 5000 ? "+" : ""} horario${combos.length > 1 ? "s" : ""} posible${combos.length > 1 ? "s" : ""}</h2>
          <p class="muted">Opción ${st.idx + 1}: ${m.dias} días · ${m.ventanas} ventana${m.ventanas === 1 ? "" : "s"} · de ${hhmm(m.entrada)} a ${hhmm(m.salida)}${friends.length ? ` · ${k} con amigos` : ""}${m.topes ? ` · <b class="text-rose-600" data-topes>${m.topes} tope${m.topes > 1 ? "s" : ""}</b>` : ""}</p></div>
        <label class="field w-full sm:w-56">Ordenar por<select class="input" data-orden>${Object.entries(ORDEN).filter(([o]) => (o !== "amigos" || friends.length) && (o !== "topes" || conTopes)).map(([o, [, l]]) => `<option value="${o}" ${o === st.orden ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <button class="btn" data-mover="-1" ${combos.length < 2 ? "disabled" : ""}>Anterior</button>
        <span class="min-w-[5.5em] text-center text-sm font-medium">${st.idx + 1} de ${combos.length}</span>
        <button class="btn" data-mover="1" ${combos.length < 2 ? "disabled" : ""}>Siguiente</button>
      </div>
      <div class="mt-3 overflow-x-auto">${grillaSemana(c, quien)}</div>
      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <button class="btn-primary" data-elegir ${mia ? "disabled" : ""}>${mia ? "✓ Es tu elección" : "Elegir esta opción"}</button>
        <button class="btn" data-crear>Crear semestre con este horario</button>
      </div>
      <p class="muted mt-1">${mia ? "Tus amigos ven esta opción." : "Al elegirla, tus amigos de Faltapp la ven y pueden coincidir contigo."}</p>
      ${friends.length ? `<section class="card mt-4"><h2 class="h2">Lo que eligieron tus amigos</h2><ul class="mt-2 divide-y divide-fg/10">${friends.map((f) => {
        const n = c.filter((x) => f.sections.includes(x.id)).length;
        return `<li class="flex items-center gap-2 py-2 text-sm">${avatar(f, "sm")}<span class="flex-1">${esc(f.display_name)}</span><span class="text-slate-500">${n ? `${n} clase${n > 1 ? "s" : ""} juntos` : "Sin clases juntos"}</span></li>`;
      }).join("")}</ul></section>` : ""}
      ${combos.length > 1 ? `<section class="card mt-4 overflow-x-auto"><h2 class="h2">Todas las opciones${combos.length > 30 ? " (primeras 30)" : ""}</h2>
        <table class="mt-2 w-full text-sm"><thead class="text-left text-xs text-slate-500"><tr><th class="py-1">#</th><th>Días</th><th>Ventanas</th><th>Horario</th>${friends.length ? "<th>Amigos</th>" : ""}${conTopes ? "<th>Topes</th>" : ""}<th>Lo que cambia</th></tr></thead>
        <tbody>${combos.slice(0, 30).map((o, i) => `<tr data-opcion="${i}" class="cursor-pointer border-t border-fg/10 ${i === st.idx ? "bg-indigo-50" : ""}"><td class="py-1.5">${i + 1}${o.id === saved ? " ✓" : ""}</td><td>${o.m.dias}</td><td>${o.m.ventanas}</td><td>${hhmm(o.m.entrada)}–${hhmm(o.m.salida)}</td>${friends.length ? `<td>${o.k}</td>` : ""}${conTopes ? `<td class="${o.m.topes ? "font-semibold text-rose-600" : ""}">${o.m.topes}</td>` : ""}
          <td>${esc(o.c.filter((x) => varios.has(x.course.code + x.sec[0])).map((x) => `${x.course.name.split(" ").slice(0, 3).join(" ")} ${x.sec}`).join(" · ") || "—")}</td></tr>`).join("")}</tbody></table></section>` : ""}`;
    $("[data-orden]", out).onchange = (e) => { st.orden = e.target.value; st.idx = 0; pintar(); };
    $$("[data-mover]", out).forEach((b) => (b.onclick = () => { st.idx = (st.idx + Number(b.dataset.mover) + combos.length) % combos.length; pintar(); }));
    $$("[data-opcion]", out).forEach((tr) => (tr.onclick = () => { st.idx = Number(tr.dataset.opcion); pintar(); }));
    $("[data-elegir]", out).onclick = async () => {
      await api("PUT", `/offers/${offer.id}/plan`, { courses: st.sel, sections: c.map((x) => x.id) });
      saved = id;
      toast("Elegida: tus amigos ya la ven");
      pintar();
    };
    $("[data-crear]", out).onclick = () => crearSemestre(offer, c);
  };
  v.addEventListener("change", (e) => {
    const { ramo: code, choca } = e.target.dataset || {};
    if (choca !== undefined) {
      st.choca = e.target.checked ? [...new Set([...st.choca, choca])] : st.choca.filter((x) => x !== choca);
      st.idx = 0;
      return pintar();
    }
    if (code === undefined) return;
    st.sel = e.target.checked ? [...new Set([...st.sel, code])] : st.sel.filter((x) => x !== code);
    $(`[data-choca-de="${CSS.escape(code)}"]`, v).classList.toggle("hidden", !e.target.checked);
    st.idx = 0;
    cuentas();
    pintar();
  });
  cuentas();
  pintar();
}

// un ramo de Teoría (con sus bloques de teoría y ejercicio) y uno de Laboratorio, con el % mínimo de la ULS (como el PDF)
function crearSemestre(offer, combo) {
  const cal = CALENDARS.find((c) => c.term === offer.term), ramos = {};
  for (const x of combo) {
    if (!x.bl.length) continue;
    const kind = x.sec[0] === "L" ? "L" : "T", r = (ramos[x.course.code + kind] ||= { name: x.course.name.slice(0, 80), kind, min_pct: kind === "L" ? 70 : 60, slots: [] });
    r.slots.push(...x.bl.map((b) => ({ weekday: b.d, start_time: hhmm(b.i), end_time: hhmm(b.f) })));
  }
  const lista = Object.values(ramos);
  openDialog(`
    <form class="space-y-3 p-5" data-nuevo>
      <h2 class="h2">Crear el semestre con este horario</h2>
      <p class="muted">Se crea con ${lista.length} ramo${lista.length === 1 ? "" : "s"} y sus bloques, y pasa a ser tu semestre activo. El actual queda guardado: lo vuelves a activar en Semestre.</p>
      <label class="field">Nombre<input class="input" name="name" required maxlength="60" value="${esc(cal?.name || offer.term.slice(2) + "-" + offer.term[0])}"></label>
      <div class="grid grid-cols-2 gap-3">
        <label class="field">Primer día de clases<input class="input" name="start_date" type="date" required value="${cal?.start || ""}"></label>
        <label class="field">Último día de clases<input class="input" name="end_date" type="date" required value="${cal?.end || ""}"></label>
      </div>
      ${cal ? `<p class="muted text-sm">Fechas del calendario académico ULS (inicio y término de clases), con sus recesos.</p>` : ""}
      <div class="grid grid-cols-2 gap-2"><button type="button" class="btn" data-close>Cancelar</button><button class="btn-primary">Crear semestre</button></div>
    </form>`, (d) => {
    $("[data-nuevo]", d).onsubmit = async (e) => {
      e.preventDefault();
      const s = await api("POST", "/semesters", { ...formData(e.target), country_code: "CL" }); // shortcut: la oferta viene de Phoenix (ULS, Chile); otro portal traería su país
      await cargarRecesos(s, cal);
      for (const r of lista) await api("POST", `/semesters/${s.id}/courses`, r);
      closeDialog();
      toast(`Semestre ${s.name} creado con ${lista.length} ramo${lista.length === 1 ? "" : "s"}${s.holidays_loaded ? " y feriados" : ""}. Revisa el % mínimo de cada uno${metricas(combo).topes ? "; en los topes, en Inicio eliges a cuál vas" : ""}.`);
      location.hash = "#horario";
    };
  });
}

// ---------- router ----------
const routes = { login, inicio, horario, semestre, perfil, importar, amigos, propuestas, agenda, notas, verificar, restablecer, armar };
const PUBLIC = ["login", "verificar", "restablecer"]; // se ven sin sesión (las dos últimas llegan por correo)
let shown = null; // pantalla que se ve ahora: solo se anima al cambiar de pantalla, no al refrescar la misma
let renderSeq = 0;
async function render() {
  const [name, arg] = location.hash.slice(1).split("/");
  const route = routes[name] ? name : token ? "inicio" : "login";
  if (!token && !PUBLIC.includes(route)) { location.hash = "#login"; return; }
  if (token && route === "login") { location.hash = "#inicio"; return; }
  $("#nav").classList.toggle("hidden", !token);
  $$("#nav [data-route]").forEach((a) => a.classList.toggle("text-indigo-600", a.dataset.route === route));
  const v = $("#view"), changed = route !== shown, seq = ++renderSeq;
  // entre pestañas de la barra, la nueva pantalla entra desde el lado de la pestaña tocada; si no, entra desde abajo
  const order = $$("#nav [data-route]").map((a) => a.dataset.route), a = order.indexOf(shown), b = order.indexOf(route);
  const dir = a < 0 || b < 0 ? "" : b < a ? "-l" : b > a ? "-r" : "";
  document.title = "Faltapp";
  // respuesta al tiro al tocar: la pantalla anterior se corre hacia el otro lado y se desenfoca mientras carga la nueva
  if (changed && shown) { v.classList.remove("leaving", "leaving-l", "leaving-r"); v.classList.add("leaving" + dir); }
  try {
    if (token) ME = await api("GET", "/me"); // con copia guardada no espera, y así sigue lo que diga el servidor
    $("#hdr").innerHTML = ME ? `<a href="#perfil" class="flex items-center gap-2 opacity-95">${avatar(ME, "sm")}@${esc(ME.username)}</a>` : "";
    // cada pantalla se arma aparte y entra solo si sigue siendo la última pedida: una más lenta no pisa a la nueva
    const box = document.createElement("div");
    await routes[route](box, arg);
    if (seq !== renderSeq || !box.childNodes.length) return; // otra pantalla en camino, o esta redirigió
    v.replaceChildren(box);
    edited = false;
    if (ME) { refreshBadge(); syncPush(); }
    // === false: una copia guardada de antes no trae el dato. Y la copia puede ser de antes de crear el código (en este
    // u otro aparato): se confirma con el servidor antes de exigirlo
    if (ME?.has_recovery === false && !$("#dlg").open) {
      request("GET", "/me", null, { quiet: true }).then((me) => { if (me.has_recovery === false && !$("#dlg").open) requireRecovery(); }, () => {});
    }
  } catch (e) {
    console.warn(e); // el error ya se mostró como toast
  }
  if (seq !== renderSeq) return;
  v.classList.remove("leaving", "leaving-l", "leaving-r");
  if (changed) {
    shown = route;
    scrollTo(0, 0);
    v.classList.remove("entering", "entering-l", "entering-r");
    void v.offsetWidth; // reinicia la animación
    v.classList.add("entering" + dir);
  }
}

$("#view").addEventListener("input", () => { edited = true; });
addEventListener("hashchange", () => { closeDialog(); render(); });
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
