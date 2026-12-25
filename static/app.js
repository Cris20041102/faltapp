"use strict";

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => iso(new Date());
const parse = (s) => new Date(s + "T12:00:00");
const weekdayOf = (s) => (parse(s).getDay() + 6) % 7; // 0 = lunes, como en el backend

// íconos propios: trazos de 24x24 (los del menú están en index.html)
const ICONS = {
  horario: "M4.5 5.5h15v14h-15zM4.5 10h15M9.5 10v9.5m5-9.5v9.5M4.5 15h15M16 3.5v4",
  amigos: "M11.5 11a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5ZM4.5 19.5v-1.25A4.25 4.25 0 0 1 8.75 14h5.5a4.25 4.25 0 0 1 4.25 4.25v1.25zM17 5a3 3 0 0 1 0 5.5M19 14a3.5 3.5 0 0 1 2 3",
  propuestas: "M4 6h16v12H4zM4.5 7l7.5 6 7.5-6M15.5 4h3",
  notas: "M6 4h12v16H6zM9 10h6m-6 4h6M14 6.5h2",
  agenda: "M4.5 6h15v13.5h-15zM4.5 10h15M8 4v4m8-4v4m-7 7 2 2 4-4",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4",
  moon: "M20 15.5A8.6 8.6 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z",
  prev: "m14.5 6-6 6 6 6",
  next: "m9.5 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 4.5 4.5L19 7",
  stop: "M7.5 3.5h9l4 4v9l-4 4h-9l-4-4v-9zM8.5 12h7",
  limit: "M10.8 4.7a1.4 1.4 0 0 1 2.4 0l7.3 12.4a1.4 1.4 0 0 1-1.2 2.1H4.7a1.4 1.4 0 0 1-1.2-2.1zM12 9v3.5m0 3h.1",
  bell: "M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zm5 3h4m-2-18v2",
  import: "M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5",
  test: "M12 5 19 12 12 19 5 12z",
  absent: "M6 6h12v12H6zM9 15l6-6",
  attended: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z",
  undo: "M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3",
  add: "M12 5v14M5 12h14",
  trash: "M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14m-8 3v7m4-7v7",
  edit: "m5 15-1 5 5-1L20 8l-4-4L5 15Zm8-8 4 4",
  copy: "M8 8h12v12H8zM5 16H4V4h12v1m-5 6h6m-6 3h4",
  error: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3 6 6 6m0-6-6 6",
  secured: "M12 3 5 6v5c0 4.5 2.8 7.7 7 10 4.2-2.3 7-5.5 7-10V6l-7-3Zm-3 9 2 2 4-4",
  failing: "M4 5v14h16M7 9l5 4 3-1 4 4m-4 0h4v-4",
  key: "M10 13a5 5 0 1 1 3.5-8.5 5 5 0 0 1 0 7L6 19H3v-3l3.5-3.5M11 7h.1",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6M8 4h3",
  appearance: "M12 4a8 8 0 1 0 0 16c2 0 1-2 2.5-3.5S20 17 20 13a9 9 0 0 0-8-9ZM8 10h.1m2.9-2h.1m3.9 1h.1m1.9 3h.1",
  career: "m3 9 9-5 9 5-9 5-9-5Zm4 3v5c3 2 7 2 10 0v-5m3-2v6",
  exam: "M6 5h12v15H6zM9 8h6m-6 4h6m-6 4h4M15 3v4",
  makeup: "M5 6h14v14H5zM5 10h14M9 4v4m6-4v4m-6 7h6m-3-2 3 2-3 2",
  justified: "M5 4h10l4 4v12H5zM15 4v5h4m-10 5 2 2 4-4",
  profile: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM4 20v-2a4 4 0 0 1 4-4h6m1 4 2 2 4-4",
  calendar: "M4 6h16v14H4zM4 10h16M8 4v4m8-4v4m-8 6h2m4 0h2m-8 3h2",
  streak: "M12 3c2 4 5 6 6 10a6 6 0 1 1-12 0c0-2 1-4 2-5 0 2 1 2 2 3 2-3 2-5 2-8Zm0 11c-1 2-2 3-2 4",
  logout: "M11 5H5v14h6m-1-7h11m-4-4 4 4-4 4",
  photo: "M4 6h16v13H4zM8 6l1.5-2h5L16 6m-7 6a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z",
  phone: "M7 3h10v18H7zM7 6h10m-6 12h2",
  rocket: "M8 15 5 12l3-4 4-1c2-3 5-4 8-4 0 3-1 6-4 8l-1 4-4 3-3-3Zm5-5 2-2M7 17l-3 3m3-1 2-2",
  arrange: "M4 5h16v14H4zM4 9h16m-11 0v10m5-10v10M6 13h1m4 2h1m4-3h2",
};
const icon = (name, size = 18, cls = "") => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 ${cls}"><path d="${ICONS[name]}"/></svg>`;
// encabezado de cada pantalla; back: pantalla a la que vuelve
const titulo = (t, { kicker = "Falven", desc = "", tools = "", back = "" } = {}) => `
  <header class="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4 lg:mb-6">
    <div class="min-w-0">
      ${back ? `<a href="#${back}" class="link mb-1 inline-flex min-h-11 items-center gap-1 text-sm">${icon("prev", 17)}${back[0].toUpperCase() + back.slice(1)}</a>`
        : `<p class="mb-1 flex items-center gap-2 text-sm font-extrabold text-brand"><span class="h-2 w-2 shrink-0 rounded-full bg-accent"></span>${kicker}</p>`}
      <h1 class="h1">${t}</h1>${desc ? `<p class="muted mt-2 max-w-2xl">${desc}</p>` : ""}
    </div>${tools ? `<div class="flex flex-wrap items-center gap-2">${tools}</div>` : ""}
  </header>`;
const cerrar = `<button type="button" data-close class="btn-icon" aria-label="Cerrar">${icon("close")}</button>`;
const dlgTitulo = (t, sub = "") => `<div class="mb-4 flex items-start justify-between gap-2"><div class="min-w-0"><h2 class="h2">${t}</h2>${sub ? `<p class="muted mt-1">${sub}</p>` : ""}</div>${cerrar}</div>`;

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
  verde: { icon: "check", tone: "text-good", soft: "bg-good-soft text-good", label: "Puedes faltar" },
  amarillo: { icon: "limit", tone: "text-warn", soft: "bg-warn-soft text-warn", label: "Justo en el límite" },
  rojo: { icon: "stop", tone: "text-bad", soft: "bg-bad-soft text-bad", label: "No puedes faltar" },
  falta: { icon: "absent", tone: "text-brand", soft: "text-brand", label: "Falta marcada" },
  asistio: { icon: "attended", tone: "text-muted", soft: "text-muted", label: "Fuiste" },
  gris: { tone: "text-muted", label: "Sin clases" },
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

// ---------- movimiento (el de botones, cuadros y cambio de pantalla está en tailwind.css) ----------
const CALMA = matchMedia("(prefers-reduced-motion: reduce)"); // «Reducir movimiento» del teléfono: nada se anima
// el elemento llega a como está ahora partiendo de `desde` (un cuadro o varios)
const anima = (el, desde, duration = 350) => { if (!CALMA.matches) el?.animate([].concat(desde, {}), { duration, easing: "cubic-bezier(.32, .72, 0, 1)" }); };

// el último botón tocado: mientras el servidor responde se ve ocupado (aria-busy) y otro toque no repite el envío; con un error se sacude
let tocado = null;
addEventListener("click", (e) => {
  tocado = e.target.closest("button, label[class*=btn]");
  if (tocado?.matches("[aria-busy]")) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener("touchstart", () => {}, { passive: true }); // sin esto en iPhone los botones no se hunden al tocarlos

// Al actualizar lo que ya se ve nada salta: cada tarjeta, fila o bloque se desliza desde donde estaba y lo nuevo aparece.
// data-k dice quién es quién; si la clave incluye el valor (las faltas que quedan, una respuesta), al cambiar cuenta como nuevo
const piezas = (zona) => $$("section, details.card, [data-k]", zona)
  .map((e) => [e, e.dataset.k || $("h2, summary", e)?.textContent, e.getBoundingClientRect()]).filter(([, k, r]) => k && r.width);
function deslizar(zona, cambiar) {
  const antes = new Map(piezas(zona).map(([, k, r]) => [k, r])), corrida = new Map();
  cambiar();
  if (!antes.size) return; // recién dibujado: no hay de dónde venir
  for (const [e, k, r] of piezas(zona)) {
    const a = antes.get(k), [mx, my] = corrida.get([...corrida.keys()].findLast((m) => m.contains(e))) || [0, 0]; // lo que ya se mueve con la tarjeta que lo contiene
    const x = a ? a.x - r.x : mx, y = a ? a.y - r.y : my;
    corrida.set(e, [x, y]);
    if (!a && e.matches("[data-sello]")) anima(e, [{ opacity: 0, transform: "rotate(-24deg) scale(2.4)" }, { opacity: 1, transform: "rotate(-6deg) scale(.9)", offset: .55 }], 500);
    else if (!a) anima(e, { opacity: 0, transform: "translateY(-8px) scale(.97)" });
    else if (x !== mx || y !== my) anima(e, { transform: `translate(${x - mx}px, ${y - my}px)` });
  }
}

// bad: true = error, "aviso" = advertencia. undo (opcional): función que revierte lo recién hecho; el aviso trae un botón «Deshacer» y dura el doble
function toast(msg, bad = false, undo) {
  const box = $("#toast");
  if (bad === true) anima(tocado, [0, -7, 6, -4, 2].map((x) => ({ transform: `translateX(${x}px)` })));
  if (bad && [...box.children].some((x) => x.textContent === msg)) return; // ya se está viendo (sin internet fallan varias cosas a la vez)
  const el = document.createElement("div");
  el.className = `pointer-events-auto flex max-w-sm items-center gap-2 rounded-control px-4 py-2.5 text-sm font-bold shadow-lg ${bad === "aviso" ? "bg-warn-soft text-warn" : bad ? "bg-bad-soft text-bad" : "bg-hero text-hero-fg"}`;
  el.innerHTML = `${icon(bad === "aviso" ? "limit" : bad ? "error" : "check")}<span></span>`;
  el.lastChild.textContent = msg;
  if (undo) {
    const b = document.createElement("button");
    b.className = "min-h-11 pl-3 font-extrabold underline";
    b.textContent = "Deshacer";
    b.onclick = () => { el.remove(); undo(); };
    el.append(b);
  }
  el.classList.add("toast-in");
  box.append(el);
  box.togglePopover?.(false); box.togglePopover?.(true); // vuelve a quedar arriba de todo: detrás de un cuadro abierto no se lee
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

// el botón tocado se ve ocupado hasta que hay respuesta; si se responde con lo guardado, no sigue esperando al servidor
async function api(...datos) {
  const b = tocado?.hasAttribute("aria-busy") ? null : tocado;
  b?.setAttribute("aria-busy", "true");
  try { return await pedir(...datos); } finally { b?.removeAttribute("aria-busy"); }
}

async function pedir(method, path, body, opts) {
  const key = method === "GET" && token ? "api:" + path.replace(/[?&]today=[^&]*/, "") : null; // "today" cambia a diario
  const saved = key && store.get(key), f = key && fetched[key];
  const synced = (f ? f.gen : 0) === gen; // nada cambió desde que se trajo (o desde que se abrió la app)
  if (saved && f && synced && Date.now() - f.at < FRESH_MS) return JSON.parse(saved); // recién traído: no se vuelve a pedir
  if (method !== "GET") gen++;
  const g = gen, net = waking(request(method, path, body, { ...opts, saved }));
  if (method !== "GET") net.then(() => gen++, () => gen++); // lo pedido mientras el cambio iba en camino tampoco es confiable
  if (key) net.then((d) => { store.set(key, JSON.stringify(d)); fetched[key] = { gen: g, at: Date.now() }; }, () => {});
  if (!saved) return net;
  const late = Symbol();
  const first = synced || slow ? late : await Promise.race([
    net.catch((e) => { if (e.offline) return late; throw e; }), // sin internet, lo guardado es lo que hay
    new Promise((r) => setTimeout(r, SLOW_MS, late))]);
  if (first !== late) return first;
  // se muestra lo guardado; si llega algo distinto la pantalla se actualiza sola (salvo que ya haya escrito algo: no se le borra)
  net.then((d) => {
    if (JSON.stringify(d) === saved) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { if (!edited) render(); }, 100);
  }, () => {});
  return JSON.parse(saved);
}

async function request(method, path, body, { quiet = false, saved } = {}) {
  const t = token, auth = path.startsWith("/auth");
  const r = await fetch("/api" + path, {
    method,
    headers: { ...(body instanceof Blob ? {} : { "Content-Type": "application/json" }), ...(t ? { Authorization: "Bearer " + t } : {}) },
    body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    const msg = method === "GET" || auth ? "Sin conexión: revisa tu internet" : "Sin conexión: no se guardó. Inténtalo de nuevo";
    if (!quiet && !saved) toast(msg, true); // con copia guardada se muestra esa
    throw Object.assign(new Error(msg), { offline: true });
  });
  if (r.status === 401 && !auth) {
    if (t && t === token) { // venció, o cambiaron la contraseña desde otro aparato (si la cambió aquí, esta petición salió con la sesión anterior)
      toast("Tu sesión se cerró. Vuelve a entrar", true);
      logout();
    }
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
    const hoy = k === today();
    const dia = `<span class="grid h-9 w-full max-w-10 place-items-center rounded-control ${hoy ? "bg-brand text-on-brand" : c === "falta" ? "bg-soft text-brand" : !c || c === "gris" ? "text-muted" : "text-fg"} ${c && onPick && !hoy ? "group-hover/dia:bg-soft" : ""}">${d}</span>`
      + (marks.has(k) ? icon("test", 12, `absolute right-[3px] top-[3px] ${hoy ? "text-on-brand" : "text-brand"}`) : "")
      + (c && COLOR[c].icon ? icon(COLOR[c].icon, 14, `absolute bottom-[2px] right-[2px] rounded-sm ${hoy && (c === "falta" || c === "asistio") ? "text-on-brand" : COLOR[c].soft}`) : "");
    const label = `${longDate(k)}${c ? `, ${COLOR[c].label.toLowerCase()}` : ""}${marks.has(k) ? ", prueba" : ""}`;
    const cls = `group/dia relative grid min-h-11 place-items-center text-sm font-bold`;
    cells.push(c && onPick // también los días sin clases: ahí se anota una clase recuperativa
      ? `<button data-k="d${k}:${c}" data-date="${k}" title="${label}" aria-label="${label}" class="${cls}">${dia}</button>`
      : `<div ${c ? `data-date="${k}"` : ""} title="${label}" class="${cls}">${dia}</div>`);
  }
  el.innerHTML = `
    <div class="flex items-center justify-between gap-1">
      <button data-month-prev class="btn-icon" ${m <= first ? "disabled" : ""} aria-label="Mes anterior">${icon("prev", 17)}</button>
      <h3 class="text-sm font-extrabold">${MONTHS[mo - 1]} ${y}</h3>
      <button data-month-next class="btn-icon" ${m >= last ? "disabled" : ""} aria-label="Mes siguiente">${icon("next", 17)}</button>
    </div>
    <div class="mt-1 grid grid-cols-7 text-center text-sm font-bold text-muted">${[...SHORT, "Dom"].map((d) => `<div class="py-1">${d}</div>`).join("")}</div>
    <div class="grid grid-cols-7">${cells.join("")}</div>`;
  const mover = (n) => {
    calMonths[key] = shiftMonth(m, n);
    calendar(el, key, colors, range, onPick, marks);
    anima(el.lastElementChild, { opacity: 0, transform: `translateX(${28 * n}px)` }); // el mes entra desde el lado de la flecha
  };
  $("[data-month-prev]", el).onclick = () => mover(-1);
  $("[data-month-next]", el).onclick = () => mover(1);
  if (onPick) $$("button[data-date]", el).forEach((b) => (b.onclick = () => onPick(b.dataset.date)));
}

const legend = (keys = ["verde", "amarillo", "rojo", "falta", "asistio"], withTests = false) =>
  `<ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-line pt-3 text-sm font-bold text-muted">${withTests ? `<li class="flex items-center gap-1">${icon("test", 14, "text-brand")}Prueba</li>` : ""}${keys.map((k) => `<li class="flex items-center gap-1">${icon(COLOR[k].icon, 14, COLOR[k].tone)}${COLOR[k].label}</li>`).join("")}</ul>`;

// ---------- código de recuperación ----------
// Se muestra una sola vez (el servidor guarda solo su hash): con el usuario y este código se pone una contraseña nueva
function showRecovery(code, then) {
  openDialog(`
    <div class="p-5">
      <h2 class="h2">Tu código de recuperación</h2>
      <p class="muted">Si olvidas tu contraseña, con tu usuario y este código pones una nueva. Guárdalo (una captura o en tus notas): no lo vas a volver a ver.</p>
      <p data-recovery-code class="mt-4 rounded-control bg-soft p-3 text-center font-mono text-xl font-bold text-brand">${esc(code)}</p>
      <div class="mt-4 grid grid-cols-2 gap-2"><button data-copy-code class="btn">${icon("copy", 17)}Copiar</button><button data-saved class="btn-primary">Ya lo guardé</button></div>
    </div>`, (d) => {
    dlgLocked = true;
    $("[data-copy-code]", d).onclick = async () => { try { await navigator.clipboard.writeText(code); toast("Código copiado"); } catch { toast(code); } };
    $("[data-saved]", d).onclick = () => { dlgLocked = false; d.close(); then?.(); };
  });
}
// Cuentas creadas antes de que existieran los códigos: tienen que crear el suyo mientras siguen con la sesión abierta,
// que es lo único que prueba que la cuenta es de ellas. Se crea al tocar el botón (no solo, por si la pestaña está de fondo).
function requireRecovery() {
  openDialog(`
    <div class="p-5">
      <h2 class="h2">Crea tu código de recuperación</h2>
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
    <div class="mx-auto grid max-w-4xl items-stretch gap-4 lg:grid-cols-[1.1fr_1fr]">
      <section class="relative flex min-h-[178px] flex-col justify-center overflow-hidden rounded-panel bg-hero p-5 text-hero-fg sm:p-8">
        <span class="absolute -bottom-10 -right-9 h-44 w-44 rounded-full border border-dashed border-art/80 lg:h-60 lg:w-60"></span>
        <h1 class="relative max-w-[300px] font-display text-4xl font-bold leading-none tracking-[-.055em] lg:text-[55px]">Falta con <span class="text-art">cabeza</span></h1>
        <p class="relative mt-3 max-w-xs text-sm">Calcula cuántas clases puedes faltar y ponte de acuerdo con tus amigos.</p>
      </section>
      <section class="card">
      <div class="grid grid-cols-2 gap-1.5">
        <button data-mode="login" class="${reg ? "btn" : "btn-primary"}">Entrar</button>
        <button data-mode="register" class="${reg ? "btn-primary" : "btn"}">Crear cuenta</button>
      </div>
      <form class="mt-4 space-y-3">
        <label class="field">Usuario<input class="input" name="username" autocomplete="username" required autocapitalize="none"></label>
        ${reg ? `<label class="field">Nombre<input class="input" name="display_name" required maxlength="60"></label>` : ""}
        <label class="field">Contraseña<input class="input" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" required minlength="6"></label>
        <button class="btn-primary w-full">${reg ? "Crear cuenta" : "Entrar"}</button>
      </form>
      ${reg ? "" : `<button data-forgot class="link mt-2 min-h-11 w-full text-center text-sm">¿Olvidaste tu contraseña?</button>`}
      </section>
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
        <button class="btn-primary w-full">Cambiar contraseña y entrar</button>
      </form>
      <div data-by-mail></div>
      <button data-back class="mt-3 w-full text-center text-sm font-bold text-brand">Volver a entrar</button>
      <p class="mt-4 text-center text-sm text-muted">Sin el código ni un correo verificado no hay forma de comprobar que la cuenta es tuya: tendrás que crear una cuenta nueva.</p>
    </div>`;
  $("[data-back]", v).onclick = () => { loginMode = "login"; login(v); };
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t, recovery_code } = await api("POST", "/auth/recover", formData(e.target));
    loginMode = "login";
    toast("Contraseña cambiada. Se cerraron tus otras sesiones");
    enter(t, recovery_code);
  };
  // la opción del correo aparece cuando el servidor confirma que puede enviarlos (el formulario del código no espera por eso)
  const slot = $("[data-by-mail]", v);
  api("GET", "/auth/options", null, { quiet: true }).then(({ mail }) => {
    if (!mail) return;
    slot.innerHTML = `
      <form class="card mt-4 space-y-3">
        <p class="text-sm font-bold">¿No tienes el código? Si confirmaste tu correo en Falven, te mandamos un enlace para cambiar la contraseña.</p>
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
      <h1 class="h1">${r ? "Correo confirmado" : "Ese enlace no sirve"}</h1>
      <p class="muted mt-2">${r ? `Si olvidas tu contraseña, te mandamos a ${esc(r.email)} un enlace para cambiarla.` : "Puede que haya vencido. Pide otro desde tu perfil."}</p>
      <a href="${token ? "#perfil" : "#login"}" class="btn-primary mt-4">${token ? "Ir a mi perfil" : "Entrar a Falven"}</a>
    </div>`;
}

function restablecer(v, tok) {
  v.innerHTML = `
    <div class="mx-auto max-w-sm pt-6">
      <h1 class="h1 text-center">Pon tu contraseña nueva</h1>
      <form class="card mt-4 space-y-3">
        <label class="field">Contraseña nueva<input class="input" name="password" type="password" autocomplete="new-password" required minlength="6"></label>
        <button class="btn-primary w-full">Guardar y entrar</button>
      </form>
    </div>`;
  $("form", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t } = await api("POST", "/auth/reset", { token: tok, ...formData(e.target) });
    toast("Contraseña cambiada. Se cerraron tus otras sesiones");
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
const gradeText = (r) => !r ? "" // HTML: ícono y texto
  : r.final != null ? `${icon(r.final >= r.meta ? "secured" : "failing", 19, "inline")} Nota final ${nota(r.final)}`
  : r.need <= 1 ? `${icon("secured", 19, "inline")} Ya tienes el ${nota(r.meta)} asegurado`
  : r.need > 7 ? `${icon("failing", 19, "inline")} No alcanza: con 7,0 en todo llegarías a ${nota(r.max)}`
  : `${icon("notas", 19, "inline")} Necesitas ${nota(r.need)} en ${r.rest.length > 3 ? `lo que queda (${r.rest.length} evaluaciones)` : esc(junto(r.rest))}`;

function openGrades(c) {
  const g = c.grades || { meta: 4, items: [{ name: "Certamen 1", weight: 30 }, { name: "Certamen 2", weight: 30 }, { name: "Examen", weight: 40 }] };
  const row = (i = {}) => `
    <div data-row data-date="${i.date ?? ""}" data-kind="${i.kind ?? ""}" class="grid grid-cols-[minmax(0,1fr)_4rem_4rem_2.75rem] items-center gap-2">
      <input class="input !mt-0" name="name" maxlength="80" placeholder="Evaluación" value="${esc(i.name ?? "")}" aria-label="Evaluación">
      <input class="input !mt-0 !px-1 text-center" name="weight" inputmode="decimal" placeholder="%" value="${i.weight != null ? pct(i.weight) : ""}" aria-label="Porcentaje de ${esc(i.name ?? "la evaluación")}">
      <input class="input !mt-0 !px-1 text-center" name="grade" inputmode="decimal" placeholder="—" value="${i.grade != null ? nota(i.grade) : ""}" aria-label="Nota de ${esc(i.name ?? "la evaluación")}">
      <button type="button" data-del-row class="btn-icon text-bad" aria-label="Quitar evaluación">${icon("trash", 17)}</button>
    </div>`;
  const sh = g.shares, parte = { T: "Teoría", L: "Laboratorio" };
  const rows = sh ? ["T", "L", ""].map((k) => {
    const its = g.items.filter((i) => (i.kind || "") === k && (k || true));
    return its.length ? `${k ? `<p class="mt-3 text-sm font-bold text-muted">${parte[k]} · vale ${pct(sh[k] ?? 0)}%</p>` : ""}${its.map(row).join("")}` : "";
  }).join("") : g.items.map(row).join("");
  openDialog(`
    <form data-grades-form data-wide class="p-5">
      ${dlgTitulo(`Notas · ${esc(c.name)}`, "Pon el % de cada evaluación y las notas que ya tienes. Deja vacía la nota de lo que falta.")}
      <div class="mt-4 grid grid-cols-[minmax(0,1fr)_4rem_4rem_2.75rem] gap-2 px-1 text-sm font-bold text-muted"><span>Evaluación</span><span class="text-center">%</span><span class="text-center">Nota</span><span></span></div>
      <div data-rows class="mt-1 space-y-2">${rows}</div>
      ${sh ? `<p class="mt-2 text-sm text-muted">El % de cada evaluación es dentro de su parte (como en Phoenix). Las que agregues a mano cuentan como % de la nota final.</p>` : ""}
      <button type="button" data-add-row class="btn mt-3">${icon("add", 16)}Agregar evaluación</button>
      <label class="field mt-3">Nota que quieres sacar<input name="meta" class="input" inputmode="decimal" value="${nota(g.meta)}"></label>
      <div data-result class="mt-4 rounded-control bg-soft p-3 text-sm" aria-live="polite"></div>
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
        : `<p class="font-bold">${gradeText(r)}</p>${r.prom != null && r.final == null ? `<p class="mt-1">Llevas un ${nota(r.prom)} en lo rendido.</p>` : ""}${Math.abs(r.total - 100) > 0.5 ? `<p class="mt-1 opacity-80">Con los % que hay suma ${pct(r.total)}% de la nota final (calculado sobre eso).</p>` : ""}`;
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
    ${titulo("Notas", { kicker: esc(sem.name), desc: "Cuánto necesitas en cada ramo para aprobar.", tools: `<a href="#importar" class="btn">${icon("import", 17)}Importar de Phoenix</a>` })}
    <div class="stack">
    ${now.length ? `
      <section class="rounded-panel bg-hero p-4 text-hero-fg lg:p-5">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span data-promedio class="font-display text-[52px] font-bold leading-none tabular-nums">${nota(avg)}</span>
          <div><h2 class="font-display text-xl font-bold">Promedio del semestre</h2><p class="text-sm">Promedio simple de ${now.length} ramo${now.length === 1 ? "" : "s"} con notas, con lo rendido hasta ahora.</p></div>
          <span class="flex items-center gap-1.5 rounded-control bg-hero-chip px-3 py-2 text-sm font-bold lg:ml-auto">${risky.length ? `${icon("limit")}${risky.length} ramo${risky.length === 1 ? "" : "s"} en riesgo` : `${icon("secured")}Ningún ramo en riesgo`}</span>
        </div>
        ${risky.length ? `<ul data-riesgo class="mt-3 space-y-1 border-t border-hero-fg/20 pt-3 text-sm">${risky.map(({ g, r }) => `<li><b>${esc(g.name)}</b> · ${gradeText(r)}</li>`).join("")}</ul>` : ""}
      </section>` : ""}
    ${next.length ? `
      <section class="card"><h2 class="h2">Próximas evaluaciones</h2>
        <ul class="mt-2 divide-y divide-line text-sm">${next.map((i) => `<li class="flex gap-3 py-2"><span class="w-28 shrink-0 font-bold text-brand">${longDate(i.date).split(" ")[0]} ${shortDate(i.date)}</span><span><b>${esc(i.name)}</b> <span class="text-muted">· ${esc(i.g.name)}</span></span></li>`).join("")}</ul>
      </section>` : ""}
    <section class="split !gap-3">${gs.map((g) => {
      const r = gradeCalc(g.anchor.grades), list = items(g), risk = riskOf(r);
      const tone = !r ? "text-muted" : risk === "red" ? "text-bad" : risk === "yellow" ? "text-warn" : "text-brand";
      return `
      <article data-asignatura="${esc(g.name)}" class="card">
        <h2 class="h2">${esc(g.name)}</h2>
        <p class="muted mt-1">${g.anchor.grades?.shares ? `Teoría ${pct(g.anchor.grades.shares.T ?? 0)}% · Lab ${pct(g.anchor.grades.shares.L ?? 0)}%` : g.courses.map((c) => (c.kind === "L" ? "Lab" : "Teoría")).join(" + ")}</p>
        <p class="mt-2 text-sm font-extrabold ${tone}">${gradeText(r) || (list.length ? "Faltan los % de las evaluaciones" : "Aún sin evaluaciones")}</p>
        ${r?.prom != null && r.final == null ? `<p class="muted">Llevas un ${nota(r.prom)} en lo rendido</p>` : ""}
        ${list.length ? `<ul class="mt-2 divide-y divide-line text-sm">${list.map((i) => `
          <li class="flex items-baseline gap-2 py-2"><span class="flex-1">${i.date ? `<span class="text-muted">${shortDate(i.date)}</span> ` : ""}${esc(i.name)}${i.kind && g.anchor.grades?.shares ? ` <span class="text-muted">${i.kind === "L" ? "Lab" : "Teoría"}</span>` : ""}</span>
            <span class="text-muted">${pct(i.weight)}%</span><span class="w-8 text-right font-extrabold">${i.grade != null ? nota(i.grade) : "—"}</span></li>`).join("")}</ul>` : ""}
        <button data-edit-grades="${g.anchor.id}" class="btn mt-3">${icon("edit", 17)}${list.length ? "Editar" : "Anotar evaluaciones"}</button>
      </article>`;
    }).join("")}</section></div>`;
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
  const tone = n < 0 ? "text-bad" : n === 0 ? "text-warn" : "text-muted";
  const text = n < 0 ? "repruebas por asistencia" : n === 0 ? "quedas sin margen" : `te quedan ${n} falta${n > 1 ? "s" : ""}`;
  return `<span data-if-skip class="block text-sm ${tone}">Si ${past ? "faltaste" : "faltas"}, ${text}</span>`;
};
// para el «Deshacer» de un aviso: deja las faltas de ese día como estaban
const undoAbsences = (method, body) => async () => { await api(method, "/absences", body); render(); };

const abiertos = new Set(); // ramos con el detalle desplegado: siguen así al refrescar la pantalla
function courseCard(c, fin) {
  // mismos cortes que el calendario: con 1 falta el próximo día queda «justo en el límite»; con 0, ya no puede.
  // Terminadas las clases (fin) no quedan faltas que contar: cumplió el mínimo o no, y con qué nota va
  const nivel = c.quedan < 0 ? "rojo" : fin || c.quedan > 1 ? "verde" : c.quedan ? "amarillo" : "rojo", col = COLOR[nivel];
  const r = fin && gradeCalc(c.grades);
  const numero = !fin ? c.quedan : c.dictadas ? `${Math.floor((100 * (c.dictadas - c.reales)) / c.dictadas)}%` : "—"; // hacia abajo: 69,6% no alcanza el 70%
  const just = c.justificadas ?? 0, pct = (n) => `${Math.round((100 * n) / c.dictadas)}%`; // ??: copia guardada de antes
  return `
    <article data-k="c${c.id}" data-course="${c.id}" class="overflow-hidden rounded-panel border bg-surface ${{ verde: "border-line", amarillo: "border-warn/45", rojo: "border-bad/50" }[nivel]}">
      <details class="group/ramo" data-detalle="${c.id}" ${abiertos.has(c.id) ? "open" : ""}>
        <summary class="grid min-h-[86px] grid-cols-[64px_minmax(0,1fr)_16px] items-center gap-2.5 rounded-panel px-2.5 py-2 hover:bg-soft focus-visible:-outline-offset-2 lg:gap-3 lg:px-3">
          <span data-k="q${c.id}:${numero}" data-quedan class="grid h-16 place-items-center rounded-control font-display ${fin ? "text-[23px]" : "text-[44px]"} font-bold leading-none tracking-[-.055em] tabular-nums ${col.soft}">${numero}</span>
          <span class="min-w-0">
            <span class="block text-[15px] font-extrabold leading-tight">${esc(c.name)}</span>
            <span class="mt-0.5 block text-sm leading-tight text-muted">${c.kind === "L" ? "Lab" : "Teoría"} · ${fin ? "mínimo " : ""}${c.min_pct}%</span>
            <span class="chip mt-1 ${col.soft}">${icon(col.icon, 15)}${c.quedan < 0 ? "Reprobado por asistencia" : fin ? "Cumpliste la asistencia" : col.label}</span>
          </span>
          ${icon("down", 16, "text-muted group-open/ramo:rotate-180")}
        </summary>
        <div class="space-y-1 border-t border-line px-4 py-3 text-sm text-muted">
          <p>Van ${c.dictadas} de ${c.total} clases · mínimo ${c.minimo} · faltaste ${c.reales}${c.planeadas ? ` · planeas ${c.planeadas}` : ""}</p>
          ${c.dictadas ? `<p data-pct>Asistencia <b>${pct(c.dictadas - c.reales - just)}</b> · Justificado <b>${pct(just)}</b> · Inasistencia <b>${pct(c.reales)}</b></p>` : ""}
          ${c.makeups.map((m) => `<p class="flex items-center gap-2">${icon("makeup", 16)}<span class="flex-1">Clase del ${shortDate(m.original)} recuperada el ${longDate(m.date).toLowerCase()}</span><button data-unmakeup="${m.id}" class="btn-icon" aria-label="Quitar recuperación del ${shortDate(m.date)}">${icon("close", 16)}</button></p>`).join("")}
          ${c.justified?.length ? `<p class="flex gap-1.5">${icon("justified", 16, "mt-0.5 text-brand")}<span>Justificadas: ${c.justified.map(shortDate).join(", ")}</span></p>` : ""}
        </div>
      </details>
      ${r ? `<p class="border-t border-line px-3 py-2 text-sm font-bold ${{ red: "text-bad", yellow: "text-warn" }[riskOf(r)] || "text-brand"}">${gradeText(r)}</p>` : ""}
      ${c.faltar_todo ? `<p class="flex gap-1.5 border-t border-line bg-good-soft px-3 py-2 text-sm font-bold text-good">${icon("secured", 17, "mt-0.5")}<span>Ya puedes faltar a todas las que quedan (${c.restantes - c.planeadas})</span></p>` : ""}
      ${c.ir_seguido ? `<p class="flex gap-1.5 border-t border-line px-3 py-2 text-sm text-muted">${icon("streak", 17, "mt-0.5 text-brand")}<span>Ve a ${c.ir_seguido.clases === 1 ? "la próxima clase" : `las próximas ${c.ir_seguido.clases} clases`} (hasta el ${shortDate(c.ir_seguido.hasta)}) y después puedes faltar a ${c.ir_seguido.luego === 1 ? "la que queda" : `las ${c.ir_seguido.luego} que quedan`}</span></p>` : ""}
    </article>`;
}

// boletos del cuadro «Días completos que aún puedes faltar»
const BOLETOS = `<svg aria-hidden="true" class="h-auto w-full" viewBox="0 0 265 171" fill="none">
  <path d="M22 124c-16-25 34-63 96-79 63-16 119-10 127 13 10 28-37 61-103 81-56 17-112 11-120-15Z" stroke="currentColor" stroke-opacity=".64" stroke-dasharray="3 5"/>
  <path d="M218 98v20m-10-10h20m-186-65v14m-7-7h14m144 84v12m-6-6h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <g transform="translate(66 35) rotate(-14 72 48)" class="stroke-ticket-ink"><rect y="5" width="133" height="89" rx="11" class="fill-ticket-back" stroke-width="2"/><path d="M14 27h105M15 68h31m53 0h19" stroke-width="1.5" stroke-linecap="round"/></g>
  <g transform="translate(83 31) rotate(12 65 48)" class="stroke-ticket-ink">
    <path d="M12 3h109a11 11 0 0 1 11 11v22a11 11 0 0 0 0 22v22a11 11 0 0 1-11 11H12A11 11 0 0 1 1 80V58a11 11 0 0 0 0-22V14A11 11 0 0 1 12 3Z" class="fill-ticket-front" stroke-width="2"/>
    <path d="M38 12v70" stroke-dasharray="2 4" stroke-linecap="round"/><circle cx="83" cy="46" r="22" class="fill-ticket-stamp" stroke-width="1.5"/>
    <path d="m72 46 8 8 14-16M17 21h9m-9 7h9m-9 38h9m-9 7h9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g><circle cx="49" cy="128" r="3" fill="currentColor"/><circle cx="222" cy="45" r="3" fill="currentColor"/>
</svg>`;

const ARMAR = `
      <section class="flex h-full flex-wrap items-center justify-between gap-3 rounded-panel bg-hero p-4 text-hero-fg lg:p-5">
        <div class="min-w-[170px] flex-1"><p class="mb-1 flex items-center gap-2 text-sm font-bold text-art">${icon("horario", 20)}Próximo semestre</p><h2 class="h2 !text-hero-fg">Arma tu próximo semestre</h2><p class="mt-1 text-sm">Todas las combinaciones de secciones sin topes, y en cuáles coincides con tus amigos.</p></div>
        <a href="#armar" aria-label="Arma tu próximo semestre" class="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-hero-fg px-3 text-sm font-extrabold text-hero">Ver ${icon("next", 17)}</a>
      </section>`;

async function inicio(v) {
  const sem = await activeSemester();
  if (!sem) { location.hash = "#semestre"; return; }
  const [s, pstate] = await Promise.all([api("GET", `/semesters/${sem.id}/summary?today=${today()}`), pushState()]);
  const pushBanner = ["off", "ios"].includes(pstate) && !store.get("push-banner-off");
  const careerBanner = !ME.career && !store.get("career-banner-off");
  const mailBanner = s.courses.length && ME.mail_on && !ME.email && !store.get("mail-banner-off");
  const fin = today() > s.semester.end_date; // terminaron las clases: cómo quedó cada ramo y el paso al próximo semestre
  const wd = Object.entries(s.weekdays);
  // las 2 últimas jornadas con clases (hasta hoy): marcar una falta es 1 toque, sin buscar en el calendario
  const recent = fin ? [] : Object.keys(s.calendar).filter((d) => d <= today() && s.calendar[d] !== "gris").sort().slice(-2).reverse();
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
      <button data-tope-go="${go.id}" data-tope-skip="${skip.id}" data-switch="${pending(go) ? "" : 1}" aria-pressed="${on}" class="rounded-control border p-3 text-left text-sm ${on ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-fg hover:bg-soft"}">
        <span class="block font-extrabold">Voy a ${esc(go.c.name)}</span><span class="block">${after(skip)}</span></button>`;
    return `
      <section data-tope class="rounded-panel border p-4 lg:p-5 ${calm ? "border-line bg-surface" : "border-warn/45 bg-warn-soft text-warn"}">
        <h2 class="flex items-center gap-2 font-display text-xl font-bold">${icon("limit", 21)}Tope de horario · ${DAYS[a.weekday]} ${[a.start_time, b.start_time].sort()[0]}</h2>
        <p class="mt-1 text-sm">${goA || goB ? `Vas a ${esc((goA ? a : b).c.name)}; ${esc((goA ? b : a).c.name)} cuenta como falta en ese bloque.`
          : turno ? "Te turnas: cada semana marca en «¿Fuiste a clases?» a cuál faltaste."
          : `${esc(a.c.name)} y ${esc(b.c.name)} son a la misma hora. ¿A cuál vas? El otro queda como falta en ese bloque desde hoy.`}</p>
        <div class="mt-3 grid grid-cols-2 gap-2">${opt(a, b, goA)}${opt(b, a, goB)}</div>
        ${calm ? "" : `<button data-tope-turno="${key}" class="mt-1 min-h-11 text-sm font-bold underline">Me turno entre los dos</button>`}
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
  const aviso = (attr, ic, title, text, action, off) => `
    <section ${attr} class="flex flex-wrap items-center gap-2.5 rounded-panel border border-line bg-soft px-3 py-2.5 sm:px-4">
      ${icon(ic, 22, "text-brand")}<div class="min-w-[170px] flex-1 text-sm"><p class="font-extrabold">${title}</p><p class="text-muted">${text}</p></div>
      ${action}<button ${off} class="ml-auto grid h-11 w-11 place-items-center rounded-control hover:bg-surface" aria-label="Cerrar aviso">${icon("close", 19)}</button>
    </section>`;
  const orden = [...s.courses].sort((a, b) => a.quedan - b.quedan); // primero los ramos con menos margen
  v.innerHTML = `
    <header class="mb-4 flex items-end justify-between gap-2 border-b border-line pb-3 lg:mb-5">
      <div class="min-w-0"><p class="mb-1 flex items-center gap-2 text-sm font-extrabold text-brand"><span class="h-2 w-2 shrink-0 rounded-full bg-accent"></span><span><span class="max-sm:hidden">Semestre · </span>${esc(sem.name)}</span></p><h1 class="font-display text-[26px] font-bold leading-none tracking-[-.05em] lg:text-[32px]">Inicio</h1></div>
      <div class="flex shrink-0 gap-1.5 sm:gap-2">${[["importar", "Importar de Phoenix", "Phoenix", "import"], ["semestre", "Fechas y feriados", "Feriados", "agenda"]].map(([to, label, short, ic]) => `
        <a href="#${to}" aria-label="${label}" class="btn !px-2 sm:!px-3.5">${icon(ic, 18, "text-brand")}<span class="hidden min-[380px]:inline sm:hidden">${short}</span><span class="hidden sm:inline">${label}</span></a>`).join("")}</div>
    </header>
    <div class="stack">
    ${mailBanner ? aviso("data-mail-banner", "mail", "Agrega un correo", "Si olvidas tu contraseña, te mandamos un enlace para recuperar tu cuenta.", `<a href="#perfil/correo" class="btn">Agregar correo</a>`, "data-mail-dismiss") : ""}
    ${fin ? `<div>${ARMAR}
      <p class="mt-1 text-sm text-muted">¿Ya sabes tu horario? <a href="#semestre/nuevo" class="link inline-flex min-h-11 items-center">Crea tu próximo semestre</a></p></div>` : ""}
    ${topes.length ? `<div class="grid items-start gap-3 xl:grid-cols-2">${topes.map(tope).join("")}</div>` : ""}
    ${s.courses.length && s.courses.every((c) => c.faltar_todo) ? `
      <section class="flex gap-3 rounded-panel bg-good-soft p-4 text-good lg:p-5">${icon("secured", 24)}
        <div><p class="font-extrabold">Ya puedes faltar a todo lo que queda del semestre</p>
        <p class="mt-1 text-sm">Por asistencia ya cumples en todos tus ramos. Ojo con las pruebas: revisa tu <a href="#agenda" class="font-bold underline">Agenda</a>.</p></div>
      </section>` : ""}
    ${pruebas.length ? `
      <section data-pruebas class="card">
        <div class="flex items-center justify-between gap-2"><h2 class="h3">${icon("exam", 22, "text-brand")}Pruebas esta semana</h2><a href="#agenda" class="link text-sm">Agenda</a></div>
        <ul class="mt-2 divide-y divide-line text-sm">${pruebas.map(({ e, g, r }) => `
          <li class="py-2"><span class="font-extrabold">${e.date === today() ? "Hoy" : e.date === tomorrow ? "Mañana" : longDate(e.date)}${e.time ? ` ${e.time}` : ""}</span> · ${esc(e.title)}${g ? ` <span class="text-muted">· ${esc(g.name)}</span>` : ""}
            ${needText(r) ? `<span class="block font-bold ${riskOf(r) === "red" ? "text-bad" : riskOf(r) === "yellow" ? "text-warn" : "text-brand"}">${needText(r)}</span>` : ""}</li>`).join("")}</ul>
      </section>` : ""}
    <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(350px,.53fr)] lg:gap-6">
      <div class="contents lg:block lg:space-y-6">
        ${s.courses.length ? `
        <section ${fin ? "data-cierre" : ""} class="order-first">
          <div class="mb-3 flex items-end justify-between gap-2">
            <div><p class="mb-1 text-sm font-extrabold text-brand">${fin ? `Terminó el ${longDate(s.semester.end_date).split(" ").slice(1).join(" ")}` : "Tus ramos"}</p><h2 class="font-display text-[32px] font-bold leading-none tracking-[-.048em] xl:text-[40px]">${fin ? "Asistencia final" : "Faltas disponibles"}</h2></div>
            <span class="shrink-0 rounded-control border border-line bg-surface px-2 py-1 text-sm font-bold text-muted">${fin ? `${s.courses.filter((c) => c.quedan >= 0).length} de ${s.courses.length} cumplidos` : `${s.courses.length} ramo${s.courses.length === 1 ? "" : "s"}`}</span>
          </div>
          <div class="grid items-start gap-2 xl:grid-cols-2">${orden.map((c) => courseCard(c, fin)).join("")}</div>
          ${fin ? `<p class="muted mt-2">Según las faltas que marcaste o importaste.</p>` : ""}
        </section>` : `
        <section class="card text-center">
          <p class="font-bold">Aún no cargas tu horario.</p>
          <a href="#horario" class="btn-primary mt-3">Cargar horario</a>
        </section>`}
        ${s.courses.length && !fin ? `
        <section class="relative isolate overflow-hidden rounded-panel bg-hero p-4 text-hero-fg lg:px-5">
          <div class="pointer-events-none absolute right-0 top-0 -z-10 w-[29%] max-w-[180px] text-art lg:right-3 lg:w-[32%]">${BOLETOS}</div>
          <h2 class="max-w-[69%] font-display text-lg font-bold leading-tight lg:text-xl">Días completos que aún puedes faltar</h2>
          <div class="mt-3 grid gap-1.5 ${wd.length > 5 ? "grid-cols-6" : "grid-cols-5"} sm:max-w-[66%]">${wd.map(([w, n]) => `
            <div class="flex flex-wrap items-center justify-center gap-x-1.5 rounded-control bg-hero-chip py-1.5 text-sm font-bold" title="Puedes faltar ${n} ${DAYS[w].toLowerCase()} más"><span>${SHORT[w]}</span><strong class="tabular-nums">${n}</strong></div>`).join("")}
          </div>
        </section>` : ""}
        ${s.days.total && !fin ? `
        <section data-progress class="card !py-3.5">
          <h2 class="flex items-center justify-between gap-2 text-sm font-extrabold"><span>Llevas ${s.days.done} de ${s.days.total} días de clases</span><span class="tabular-nums text-brand">${Math.round((100 * s.days.done) / s.days.total)}%</span></h2>
          <div class="my-2 h-1.5 overflow-hidden rounded-full bg-soft"><div class="h-full rounded-full bg-accent" style="width:${Math.round((100 * s.days.done) / s.days.total)}%"></div></div>
          <p class="text-sm text-muted">${today() < s.semester.start_date ? `Las clases parten el ${longDate(s.semester.start_date).toLowerCase()}` : s.days.total - s.days.done ? `Quedan ${s.days.total - s.days.done} días de clases` : "Se terminaron las clases del semestre"}</p>
        </section>` : ""}
        ${s.ir_seguido ? `
        <section data-ir class="flex gap-2.5 rounded-panel border border-line bg-soft p-4 text-sm font-bold">${icon("streak", 22, "text-brand")}
          <p>Si vas seguido ${s.ir_seguido.dias === 1 ? "el próximo día de clases" : `los próximos ${s.ir_seguido.dias} días de clases`} (hasta el ${longDate(s.ir_seguido.hasta).toLowerCase()}), después puedes faltar a todo lo que queda del semestre.</p>
        </section>` : ""}
      </div>
      <div class="contents lg:block lg:space-y-6">
        <section class="card !px-3 sm:!px-4 lg:!px-5"><h2 class="h2 mb-2 flex items-center gap-2">${icon("agenda", 22, "text-brand")}Calendario</h2><div id="cal"></div>${legend(fin ? ["falta", "asistio"] : undefined, true)}</section>
        ${s.courses.length && recent.length ? `
        <section id="fuiste" class="card -order-1 scroll-mt-4">
          <h2 class="h2 flex items-center gap-2">${icon("check", 22, "text-brand")}¿Fuiste a clases?</h2>
          <p class="muted mt-1.5">Toca la clase a la que faltaste.</p>${recent.map((d) => {
            const marked = new Set(s.absences.filter((a) => a.date === d).map((a) => a.slot_id));
            return `
          <h3 class="mt-3 text-sm font-extrabold text-brand">${dayLabel(d)}</h3>
          <ul class="mt-1.5 space-y-1.5">${slotsOn(s.courses, d).map((x) => `
            <li><button data-k="f${d}:${x.id}:${marked.has(x.id)}" data-quick="${d}" data-slot-id="${x.id}" data-ramo-nombre="${esc(x.c.name)}" aria-pressed="${marked.has(x.id)}" class="flex min-h-14 w-full items-center justify-between gap-2 rounded-control border border-line px-2.5 py-1.5 text-left text-sm hover:bg-soft ${marked.has(x.id) ? "bg-soft" : ""}">
              <span class="min-w-0"><span class="block font-extrabold">${esc(x.c.name)}</span><span class="block text-muted">${x.c.kind === "L" ? "Lab" : "Teoría"} · ${x.start_time.slice(0, 5)}</span>${marked.has(x.id) ? "" : ifSkip(x.c, d < today())}</span>
              <span class="flex shrink-0 items-center gap-1 font-extrabold text-brand">${marked.has(x.id) ? `${icon("undo", 15)}Faltaste · deshacer` : "Falté"}</span></button></li>`).join("")}
          </ul>`;
          }).join("")}
        </section>` : ""}
      </div>
    </div>
    ${pushBanner ? aviso("", "bell", "Activa las notificaciones", "Te avisamos de pruebas, de cuando te quedan pocas faltas y de tus amigos.", pstate === "ios" ? `<a href="#perfil" class="btn">Cómo activarlas en iPhone</a>` : `<button data-push-on class="btn">Activar</button>`, "data-push-dismiss") : ""}
    ${careerBanner ? aviso("data-career-banner", "career", "Encuentra a tus compañeros de carrera", "Importa desde Phoenix y te recomendamos gente de tu misma carrera.", `<a href="#importar" class="btn">Importar</a>`, "data-career-dismiss") : ""}
    </div>`;
  $$("[data-detalle]", v).forEach((d) => (d.ontoggle = () => abiertos[d.open ? "add" : "delete"](Number(d.dataset.detalle))));
  const tests = new Set(s.events.filter((e) => e.kind === "prueba").map((e) => e.date));
  bindPush(v);
  for (const k of ["push", "career", "mail"]) {
    const off = $(`[data-${k}-dismiss]`, v);
    if (off) off.onclick = () => { store.set(`${k}-banner-off`, "1"); render(); };
  }
  $$("[data-quick]", v).forEach((b) => (b.onclick = async () => {
    const on = b.getAttribute("aria-pressed") !== "true", body = { date: b.dataset.quick, slot_ids: [Number(b.dataset.slotId)] };
    const r = await api(on ? "POST" : "DELETE", "/absences", body);
    r?.warnings?.forEach((m) => toast(m, "aviso"));
    if (on) toast(`Falta marcada en ${b.dataset.ramoNombre}`, false, undoAbsences("DELETE", body));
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
      ${dlgTitulo(longDate(day), `${COLOR[s.calendar[day]].label}${past || !slots.length ? "" : " · futura: queda como falta planeada"}`)}
      ${events.map((e) => `<div class="mt-2 flex gap-2 rounded-control bg-soft px-3 py-2 text-sm">${icon(e.kind === "prueba" ? "exam" : "calendar", 18, "text-brand")}<span><b>${KINDS[e.kind]}${e.course_id ? ` · ${esc(s.courses.find((c) => c.id === e.course_id)?.name ?? "")}` : ""}</b> · ${esc(e.title)}${e.time ? ` · ${e.time}` : ""}</span></div>`).join("")}
      ${justified.map((c) => `<div class="mt-2 flex gap-2 rounded-control bg-good-soft px-3 py-2 text-sm text-good">${icon("justified")}<span><b>Ausencia justificada</b> · ${esc(c.name)}</span></div>`).join("")}
      ${slots.length ? `
      <p class="mt-4 text-sm font-bold text-muted">Marca las clases a las que ${past ? "faltaste" : "vas a faltar"}:</p>
      <ul class="mt-2 space-y-2">${slots.map((x) => `
        <li><label class="flex cursor-pointer items-center gap-3 rounded-control border border-line p-2.5 text-sm hover:bg-soft">
          <input type="checkbox" data-slot="${x.id}" ${marked.has(x.id) ? "checked" : ""} class="h-5 w-5 accent-brand">
          <span class="flex-1"><span class="font-bold">${esc(x.c.name)}</span> <span class="text-sm text-muted">${x.c.kind === "L" ? "Lab" : "Teoría"}</span>${marked.has(x.id) ? "" : ifSkip(x.c, past)}</span>
          <span class="text-sm text-muted">${x.start_time}–${x.end_time}</span></label></li>`).join("")}
      </ul>
      <div class="mt-4 grid grid-cols-2 gap-2">
        <button data-all class="btn-primary">Faltar todo el día</button>
        <button data-none class="btn">Quitar faltas</button>
      </div>` : ""}
      <a href="#agenda/${day}" class="link mt-2 inline-flex min-h-11 items-center gap-1 text-sm">${icon("add", 17)}Agregar prueba o evento este día</a>
      ${s.courses.length ? `
      <details class="group/rec mt-2 rounded-control border border-line px-2.5">
        <summary class="flex min-h-11 items-center gap-2 text-sm font-bold">${icon("makeup")}¿Hubo clase recuperativa este día?${icon("down", 16, "ml-auto group-open/rec:rotate-180")}</summary>
        <form data-makeup class="space-y-3 border-t border-line py-3">
          <label class="field">Ramo<select class="input" name="course">${s.courses.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.kind === "L" ? "Lab" : "Teoría"})</option>`).join("")}</select></label>
          <label class="field">Recupera la clase del<select class="input" name="original"></select></label>
          <button class="btn-primary w-full">Guardar recuperación</button>
        </form>
      </details>` : ""}
    </div>`, (d) => {
    const warn = (r) => r?.warnings?.forEach((m) => toast(m, "aviso"));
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
let diaHorario = weekdayOf(today()) % 6; // domingo: parte en lunes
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
    ${titulo("Horario", { kicker: esc(sem.name), desc: "Agrega una clase o toca una clase para editarla. Teoría y laboratorio van como ramos separados.", tools: `<button data-nueva class="btn-primary">${icon("add")}Agregar clase</button>` })}
    <div class="split mb-5">${ARMAR}
      <section class="card flex h-full flex-wrap items-center justify-between gap-3 border-dashed">
        <div class="min-w-[155px] flex-1"><h2 class="h2">¿Eres de la ULS?</h2><p class="muted mt-1">Sube el PDF de tu horario y se cargan solos tus ramos.</p></div>
        <label class="btn relative cursor-pointer">${icon("import", 17)}Subir PDF<input type="file" accept="application/pdf" class="sr-only" aria-label="Subir PDF de horario ULS" data-pdf></label>
      </section>
    </div>
    <div class="mb-3 grid grid-cols-6 gap-1 lg:hidden" role="group" aria-label="Día de la semana">${SHORT.map((d, w) => `<button data-dia="${w}" aria-label="${DAYS[w]}" class="min-h-11 rounded-control border border-line bg-surface text-sm font-extrabold aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand">${d}</button>`).join("")}</div>
    <div class="grid min-w-0 items-stretch gap-2.5 lg:grid-cols-3 xl:grid-cols-6">${DAYS.map((d, w) => `
      <section data-columna="${w}" class="min-w-0 rounded-panel border border-line bg-surface">
        <div class="flex items-center justify-between gap-1 border-b border-line p-2.5">
          <h2 class="min-w-0 px-1 font-display text-lg font-bold leading-tight">${d}</h2>
          <button data-add="${w}" aria-label="Agregar clase el ${d}" class="btn-icon">${icon("add")}</button>
        </div>
        <ul class="space-y-2 p-2.5">${byDay[w].map((x) => `
          <li data-k="s${x.id}"><button data-slot="${x.id}" class="block min-h-[76px] w-full rounded-control border border-l-[3px] border-line p-2.5 text-left text-sm hover:brightness-95 ${x.course.kind === "L" ? "border-l-lab bg-lab-soft" : "border-l-brand bg-soft"}">
            <span class="block font-bold text-muted">${x.start_time}–${x.end_time}</span>
            <strong class="block">${esc(x.course.name)}</strong>
            <span class="block text-muted">${x.course.kind === "L" ? "Lab" : "Teoría"} · mín. ${x.course.min_pct}%</span>
            ${choca(x).map((o) => `<span class="mt-1 flex gap-1 font-bold text-bad">${icon("error", 15, "mt-0.5")}Choca con ${esc(o.c.name)}</span>`).join("")}
          </button></li>`).join("") || `<li class="muted px-1 py-2">Sin clases</li>`}
        </ul>
      </section>`).join("")}
    </div>`;
  // en el celular se ve un día a la vez
  const verDia = (w) => {
    diaHorario = w;
    $$("[data-dia]", v).forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.dia) === w));
    $$("[data-columna]", v).forEach((c) => c.classList.toggle("max-lg:hidden", Number(c.dataset.columna) !== w));
  };
  verDia(diaHorario);
  $$("[data-dia]", v).forEach((b) => (b.onclick = () => {
    const w = Number(b.dataset.dia), lado = Math.sign(w - diaHorario);
    verDia(w);
    anima($(`[data-columna="${w}"]`, v), { opacity: 0, transform: `translateX(${28 * lado}px)` });
  }));
  $("[data-nueva]", v).onclick = () => slotDialog(full, diaHorario);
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
      ${dlgTitulo(slot ? "Editar clase" : "Clase nueva")}
      <label class="field">Día<select class="input" name="weekday">${DAYS.map((d, i) => `<option value="${i}" ${i === w ? "selected" : ""}>${d}</option>`).join("")}</select></label>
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
      ${slot ? `<button type="button" data-del-course class="min-h-11 w-full text-center text-sm font-bold text-bad hover:underline">Eliminar el ramo completo</button>` : ""}
    </form>`, (d) => {
    const f = $("form", d);
    let pctTouched = !!course;
    f.min_pct.oninput = () => (pctTouched = true);
    f.kind.onchange = () => { if (!pctTouched) f.min_pct.value = f.kind.value === "L" ? 70 : 60; };
    if (f.course) f.course.onchange = () => ($("[data-new]", d).hidden = !!f.course.value);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const x = formData(f);
      const newSlot = { weekday: Number(x.weekday), start_time: x.start_time, end_time: x.end_time };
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
async function semestre(v, arg) {
  const list = await api("GET", "/semesters");
  const act = list.find((s) => s.active), fin = act?.end_date < today();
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
    ${titulo("Semestre", { back: "inicio", desc: fin ? `${esc(act.name)} ya terminó. Crea el próximo para seguir llevando tus faltas.` : "" })}
    <div class="split"><div class="stack"><section class="card">
      <h2 class="h2">${esc(act.name)}</h2>
      <form data-edit class="mt-3 grid grid-cols-2 gap-3">
        <label class="field col-span-2">Nombre<input class="input" name="name" required value="${esc(act.name)}"></label>
        <label class="field">Primer día de clases<input class="input" name="start_date" type="date" required value="${act.start_date}"></label>
        <label class="field">Último día de clases<input class="input" name="end_date" type="date" required value="${act.end_date}"></label>
        <button class="btn col-span-2">Guardar cambios</button>
      </form>
    </section>
    ${list.length > 1 ? `<section class="card"><h2 class="h2">Otros semestres</h2><ul class="mt-2 divide-y divide-line">${list.filter((s) => !s.active).map((s) => `
      <li class="flex items-center justify-between gap-2 py-2 text-sm"><span>${esc(s.name)}</span><span class="flex gap-2">
      <button data-activate="${s.id}" class="btn">Activar</button><button data-del-sem="${s.id}" class="btn-danger">Eliminar</button></span></li>`).join("")}</ul></section>` : ""}
    <details id="nuevo" class="card group/nuevo scroll-mt-4" ${fin || arg ? "open" : ""}><summary class="flex min-h-11 items-center justify-between font-bold">Nuevo semestre${icon("down", 18, "group-open/nuevo:rotate-180")}</summary><div class="mt-3">${newForm}</div></details>
    </div>
    <section class="card">
      <h2 class="h2">Días sin clases</h2>
      <p class="muted">Feriados y recesos: no cuentan como clase ni como falta.</p>
      <ul class="mt-3 divide-y divide-line">${full.no_class_days.map((d) => `
        <li class="flex items-center justify-between py-2 text-sm"><span><b>${shortDate(d.date)}</b> · ${esc(d.reason) || "Sin clases"}</span>
        <button data-del-off="${d.id}" class="btn-icon" aria-label="Quitar ${shortDate(d.date)}">${icon("close", 16)}</button></li>`).join("") || `<li class="py-2 text-sm text-muted">Ninguno todavía</li>`}
      </ul>
      <form data-off class="mt-3 grid grid-cols-2 gap-2">
        <label class="field">Desde<input class="input" name="from" type="date" required min="${act.start_date}" max="${act.end_date}"></label>
        <label class="field">Hasta (opcional)<input class="input" name="to" type="date" min="${act.start_date}" max="${act.end_date}"></label>
        <label class="field col-span-2">Motivo<input class="input" name="reason" maxlength="100" placeholder="Ej: Receso Fiestas Patrias"></label>
        <button class="btn-primary col-span-2">Agregar días sin clases</button>
      </form>
    </section></div>` : `
    ${titulo("Crea tu semestre", { desc: "Con las fechas y el país calculamos cuántas clases tendrás y cargamos los feriados." })}
    <section class="card max-w-2xl">${newForm}</section>`;

  const nf = $("[data-new]", v);
  nf.preset.onchange = () => {
    const c = CALENDARS[nf.preset.value];
    if (!c) return nf.reset(); // «Otro»: en blanco para escribirlo
    Object.entries({ name: c.name, start_date: c.start, end_date: c.end, country_code: c.country }).forEach(([k, val]) => (nf.elements[k].value = val));
  };
  const prox = CALENDARS.findIndex((c) => c.end >= today() && !list.some((s) => s.name === c.name)); // el que viene (o el actual) y aún no crea
  if (prox >= 0) { nf.preset.value = prox; nf.preset.onchange(); }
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
const AV = { sm: "h-7 w-7 text-sm", md: "h-10 w-10 text-sm", lg: "h-[84px] w-[84px] border-4 border-surface font-display text-3xl" };
const avatar = (u, size = "md") => u.avatar_url
  ? `<img src="${esc(u.avatar_url)}" alt="" class="${AV[size]} shrink-0 rounded-full bg-soft object-cover">`
  : `<span class="grid ${AV[size]} shrink-0 place-items-center rounded-full bg-soft font-extrabold text-brand">${esc(u.display_name[0]?.toUpperCase())}</span>`;
const BANNERS = { "#172f50": "Tinta", "#25456d": "Azul", "#91abd0": "Azul claro", "#f48b83": "Coral", "#e5edf8": "Blanco frío", "#435a73": "Pizarra", "#f1dbe2": "Rosa pálido", "#3461a2": "Azul ultramar" };
// el violeta era el color por defecto del estilo anterior: quien nunca eligió uno ve el de ahora
const bannerDe = (c) => (c === "#713dff" ? "#172f50" : c);
const BANNER_CLARO = ["#91abd0", "#f48b83", "#e5edf8", "#f1dbe2"];

// insignias: sello + ícono propio, por el id que manda el servidor
const SELLOS = {
  fundador: ["rocket", "M32 3 58 18v28L32 61 6 46V18Z"],
  sociable: ["amigos", "M32 4c8 0 9 4 14 6s11 2 13 8-1 10-1 14 3 8 1 14-8 6-13 8-6 6-14 6-9-4-14-6-11-2-13-8 1-10 1-14-3-8-1-14 8-6 13-8 6-6 14-6Z"],
  perfecta: ["streak", "M32 4 57 12v18c0 16-15 24-25 30C22 54 7 46 7 30V12Z"],
  verde: ["secured", "M32 4 43 11l13 1 2 13 4 7-4 8-2 12-13 2-11 6-11-6-13-2-2-12-4-8 4-7 2-13 13-1Z"],
  planificador: ["calendar", "M17 5h30l12 12v30L47 59H17L5 47V17Z"],
  organizador: ["arrange", "M8 9h48l4 23-4 23H8L4 32Z"],
};
const insignia = (b) => {
  const n = Object.keys(SELLOS).indexOf(b.id);
  if (n < 0) return "";
  const [ic, d] = SELLOS[b.id];
  return `<span title="${esc(b.desc)}" class="flex min-w-0 flex-col items-center gap-1.5 text-center text-sm font-extrabold leading-tight">
    <span class="relative grid h-16 w-16 place-items-center text-ticket-ink"><svg aria-hidden="true" class="absolute inset-0 h-full w-full" viewBox="0 0 64 64" fill="none" stroke="currentColor"><path d="${d}" class="${n % 2 ? "fill-ticket-back" : "fill-ticket-front"}" stroke-width="1.25"/><circle cx="32" cy="32" r="22" class="fill-ticket-stamp" stroke-dasharray="2 3"/><path d="M32 8v5m0 38v5m19-24h5M8 32h5" stroke-width="1.4" stroke-linecap="round"/></svg>${icon(ic, 29, "relative")}</span>${esc(b.label)}</span>`;
};

const profileCardHtml = (p) => `
  <div data-card>
    <div class="relative h-[112px] overflow-hidden" style="background:${esc(bannerDe(p.banner_color))}">
      <svg aria-hidden="true" viewBox="0 0 340 112" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="currentColor" class="absolute inset-0 h-full w-full ${BANNER_CLARO.includes(p.banner_color) ? "text-[#18385f]" : "text-[#ffaca5]"}"><path d="M122 127C175 40 285 10 362 37M142 137C201 58 289 39 368 60M177 140C224 87 300 64 368 85M290 8v25m-12.5-12.5h25" stroke-width="1.5" stroke-dasharray="4 5"/><path d="M223 31v16m-8-8h16" stroke-width="2" stroke-linecap="round"/></svg>
    </div>
    <div class="relative -mt-10 px-4 pb-4 lg:px-5">
      ${avatar(p, "lg")}
      <h2 class="h2 mt-2">${esc(p.display_name)}</h2>
      <p class="muted">@${esc(p.username)}</p>
      ${p.status ? `<p class="mt-2 flex items-center gap-1.5 text-sm font-bold">${icon("profile")}${esc(p.status)}</p>` : ""}
      ${p.career || p.year ? `<p class="mt-2 flex items-center gap-1.5 text-sm">${icon("career")}${esc([p.career, p.year && `${p.year}º año`].filter(Boolean).join(" · "))}</p>` : ""}
      ${p.bio ? `<p class="muted mt-2 whitespace-pre-line break-words">${esc(p.bio)}</p>` : ""}
      <p class="muted mt-2"><b>${p.friends}</b> amigo${p.friends === 1 ? "" : "s"}${p.mutual ? ` · <b>${p.mutual}</b> en común` : ""}</p>
      ${p.badges.length ? `<div class="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">${p.badges.map(insignia).join("")}</div>` : ""}
    </div>
  </div>`;

async function profileCard(id) {
  const p = await api("GET", `/users/${id}/profile?today=${today()}`);
  const action = id === ME.id ? `<a href="#perfil" class="btn-primary">Editar perfil</a>`
    : p.is_friend ? `<button data-fcal class="btn-primary">Ver días</button>` : `<button data-fadd class="btn-primary">Agregar</button>`;
  openDialog(`<div class="relative">${profileCardHtml(p)}
    <div class="absolute right-3 top-3">${cerrar}</div>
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
  const hint = (next, days) => `<small class="mt-1 block text-sm font-normal text-muted">${next ? `Podrás cambiarlo el ${shortDate(next.slice(0, 10))}` : `Se puede cambiar cada ${days} días`}</small>`;
  v.innerHTML = `
    ${titulo("Tu perfil")}
    <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(300px,.8fr)_minmax(0,1.2fr)] lg:gap-6"><div class="stack">
    <section class="card overflow-hidden !p-0">${profileCardHtml(p)}</section>
    <section class="card flex flex-wrap items-center gap-3">
      <label class="btn-primary relative cursor-pointer">${icon("photo", 17)}Cambiar foto<input data-avatar type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="sr-only" aria-label="Cambiar foto"></label>
      ${ME.avatar_url ? `<button data-noavatar class="btn">Quitar foto</button>` : ""}
      <span class="muted">PNG, JPG, WEBP o GIF animado, hasta 2 MB.</span>
    </section>
    ${themeCard()}
    </div><div class="stack">
    <form data-profile class="card grid grid-cols-2 gap-3">
      <h2 class="h2 col-span-2">Datos del perfil</h2>
      <label class="field col-span-2">Nombre público<input class="input" name="display_name" required maxlength="60" value="${esc(ME.display_name)}" ${ME.display_name_next_change ? "disabled" : ""}>${hint(ME.display_name_next_change, 14)}</label>
      <label class="field col-span-2">Usuario (@)<input class="input" name="username" required pattern="[a-z0-9_.]{3,30}" autocapitalize="none" value="${esc(ME.username)}" ${ME.username_next_change ? "disabled" : ""}>${hint(ME.username_next_change, 30)}</label>
      <label class="field col-span-2">Estado<input class="input" name="status" maxlength="60" value="${esc(ME.status)}" placeholder="Ej: Sobreviviendo a certámenes"></label>
      <div class="field">Carrera<p class="mt-2 text-sm font-normal">${ME.career ? esc(ME.career) : "—"}</p><small class="block text-sm font-normal text-muted">${ME.career ? "Desde Phoenix" : "Se completa al importar de Phoenix"}</small></div>
      <label class="field">Año<select class="input" name="year"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 7].map((y) => `<option value="${y}" ${ME.year === y ? "selected" : ""}>${y}º año</option>`).join("")}</select></label>
      <label class="field col-span-2">Descripción<textarea class="input" name="bio" rows="3" maxlength="160">${esc(ME.bio)}</textarea></label>
      <fieldset class="col-span-2"><legend class="field">Color del banner</legend><div class="mt-2 flex flex-wrap gap-3">${Object.entries(BANNERS).map(([c, n]) => `
        <input type="radio" name="banner_color" value="${c}" aria-label="${n}" title="${n}" ${bannerDe(ME.banner_color) === c ? "checked" : ""} class="h-9 w-9 cursor-pointer appearance-none rounded-full border border-line ring-brand ring-offset-2 ring-offset-surface checked:ring-2" style="background:${c}">`).join("")}</div></fieldset>
      <button class="btn-primary col-span-2">Guardar perfil</button>
    </form>
    <section class="card"><h2 class="h3">${icon("bell", 21)}Notificaciones</h2><div class="mt-2">${PUSH_CARD[pstate]}</div></section>
    <section class="card"><h2 class="h3">${icon("key", 21)}Código de recuperación</h2>
      <p class="muted">${ME.has_recovery ? "Ya tienes uno. Si lo perdiste, crea otro: el anterior deja de servir." : "Si olvidas tu contraseña, con este código recuperas tu cuenta. Aún no tienes uno."}</p>
      <button data-recovery class="${ME.has_recovery ? "btn" : "btn-primary"} mt-2">${ME.has_recovery ? "Crear uno nuevo" : "Crear código"}</button></section>
    ${ME.mail_on ? `
    <section id="correo" data-email-card class="card scroll-mt-4"><h2 class="h3">${icon("mail", 21)}Correo de recuperación</h2>
      <p class="muted">${ME.email ? `Confirmado: <b>${esc(ME.email)}</b>. Si olvidas tu contraseña, ahí te mandamos un enlace para cambiarla.` : "Si olvidas tu contraseña y no tienes tu código, te mandamos un enlace a tu correo para cambiarla."}</p>
      <form data-email class="mt-2 space-y-2">
        <label class="field">${ME.email ? "Cambiar por otro correo" : "Correo"}<input class="input" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="tu@correo.cl"></label>
        <button class="btn-primary">${ME.email ? "Cambiar" : "Verificar"}</button>
        ${ME.email ? `<button type="button" data-email-off class="btn">Quitar correo</button>` : ""}
      </form>
    </section>` : ""}
    <details class="card group/clave"><summary class="flex min-h-11 items-center justify-between gap-2"><span class="h3">${icon("secured", 21)}Cambiar contraseña</span>${icon("down", 18, "group-open/clave:rotate-180")}</summary>
      <form data-password class="mt-3 space-y-3">
        <input class="hidden" autocomplete="username" value="${esc(ME.username)}">
        <label class="field">Contraseña actual<input class="input" name="current" type="password" autocomplete="current-password" required maxlength="100"></label>
        <label class="field">Contraseña nueva<input class="input" name="password" type="password" autocomplete="new-password" required minlength="6" maxlength="100"></label>
        <button class="btn-primary">Guardar contraseña</button>
      </form></details>
    <div class="flex flex-wrap gap-2"><a href="#semestre" class="btn">${icon("agenda")}Semestre, fechas y feriados</a>
    <button data-logout class="btn">${icon("logout")}Cerrar sesión</button>
    <button data-borrar class="btn-danger">${icon("trash", 17)}Eliminar mi cuenta</button></div>
    </div></div>`;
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
  $("[data-password]", v).onsubmit = async (e) => {
    e.preventDefault();
    const { token: t } = await api("PUT", "/me/password", formData(e.target));
    token = t; store.set("token", t); // la sesión de antes ya no vale, tampoco aquí
    toast("Contraseña cambiada. Se cerraron tus otras sesiones");
    render();
  };
  $("[data-borrar]", v).onclick = () => openDialog(`
    <form class="space-y-3 p-5">
      ${dlgTitulo("Eliminar mi cuenta", "Se borran para siempre tus semestres, faltas, notas, agenda, amigos y propuestas. No se puede deshacer.")}
      <label class="field">Tu contraseña<input class="input" name="password" type="password" autocomplete="current-password" required maxlength="100"></label>
      <div class="grid grid-cols-2 gap-2"><button type="button" class="btn" data-close>Cancelar</button><button class="btn-danger">Eliminar para siempre</button></div>
    </form>`, (d) => {
    $("form", d).onsubmit = async (e) => {
      e.preventDefault();
      await api("DELETE", `/me?today=${today()}`, formData(e.target));
      closeDialog();
      logout();
      toast("Eliminamos tu cuenta");
    };
  });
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
  <li data-k="u${u.id}" class="flex items-center justify-between gap-2 py-3">
    <button data-profile="${u.id}" class="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-control text-left text-sm hover:bg-soft">${avatar(u)}
    <div><div class="font-extrabold">${esc(u.display_name)}</div><div class="text-sm text-muted">@${esc(u.username)}</div>${extra ? `<div class="text-sm text-brand">${extra}</div>` : ""}</div></button>
    <div class="flex gap-2">${actions}</div></li>`;

async function amigos(v) {
  const [f, sug] = await Promise.all([api("GET", "/friends"), api("GET", "/friends/suggestions")]);
  const common = (n) => (n ? `${n} amigo${n > 1 ? "s" : ""} en común` : "Nuevo en Falven");
  v.innerHTML = `
    ${titulo("Amigos", { desc: `Tu usuario es <b>@${esc(ME.username)}</b>. Compártelo para que te agreguen.`, tools: `<button data-invitar class="btn-primary">${icon("amigos")}Invitar</button>` })}
    <form data-add class="card mb-5 flex gap-2">
      <input class="input !mt-0" name="username" required placeholder="Usuario de tu amigo" aria-label="Usuario de tu amigo" autocapitalize="none">
      <button class="btn-primary shrink-0">${icon("add", 17)}Agregar</button>
    </form>
    <div class="split"><div class="stack">
    ${f.incoming.length ? `<section class="card"><h2 class="h2">Solicitudes</h2><ul class="divide-y divide-line">${f.incoming.map((u) => person(u, `<button data-accept="${u.id}" class="btn-primary">Aceptar</button><button data-remove="${u.id}" class="btn">Rechazar</button>`)).join("")}</ul></section>` : ""}
    <section class="card"><h2 class="h2">Tus amigos</h2>
      <ul class="divide-y divide-line">${f.friends.map((u) => person(u, `<button data-cal="${u.id}" class="btn">Ver días</button>`)).join("") || `<li class="py-3 text-sm text-muted">Todavía no agregas a nadie.</li>`}</ul>
    </section>
    </div><div class="stack">
    ${!sug.length && !ME.career ? `<p class="card flex items-center gap-2 text-sm text-muted">${icon("career", 20)}<span><a href="#importar" class="font-bold text-brand">Importa desde Phoenix</a> para ver compañeros de tu carrera.</span></p>` : ""}
    ${sug.length ? `<section class="card"><h2 class="h2">Personas que quizás conozcas</h2><ul class="divide-y divide-line">${sug.map((u) => person(u, `<button data-suggest="${esc(u.username)}" class="btn-primary">Agregar</button>`, common(u.mutual))).join("")}</ul></section>` : ""}
    ${f.outgoing.length ? `<section class="card"><h2 class="h2">Enviadas</h2><ul class="divide-y divide-line">${f.outgoing.map((u) => person(u, `<button data-remove="${u.id}" class="btn">Cancelar</button>`)).join("")}</ul></section>` : ""}
    </div></div>`;
  $("[data-invitar]", v).onclick = async () => {
    const d = { text: `Uso Falven para saber cuántas clases puedo faltar. Agrégame: soy @${ME.username}`, url: location.origin };
    if (navigator.share) return navigator.share(d).catch(() => {}); // cerró el menú de compartir sin elegir
    const todo = `${d.text} ${d.url}`;
    try { await navigator.clipboard.writeText(todo); toast("Invitación copiada: pégala en un chat"); } catch { toast(todo); }
  };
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
      ${dlgTitulo(`Días de ${esc(u.display_name)}`)}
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
  const tarjeta = (p) => {
    const mine = p.members.find((m) => m.id === ME.id);
    return `
      <li data-k="p${p.id}" class="py-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0"><p class="flex items-center gap-1.5 text-sm font-bold text-brand">${icon("calendar", 16)}${longDate(p.date)}</p>${p.note ? `<strong class="mt-1 block break-words">“${esc(p.note)}”</strong>` : ""}<p class="muted">Propuesta de @${esc(p.creator.username)}</p></div>
          ${p.date < today() ? `<span class="chip bg-soft text-muted">Pasada</span>`
            : p.creator.id !== ME.id && mine?.status === "accepted" ? `<span data-k="sello${p.id}" data-sello class="chip shrink-0 origin-right -rotate-6 bg-ticket-front text-ticket-ink">${icon("check", 15)}Te sumaste</span>` : ""}
        </div>
        <ul class="mt-2 space-y-1.5 text-sm">${p.members.map((m) => `
          <li class="flex items-center justify-between gap-2"><span class="font-bold">${esc(m.display_name)}</span>
          <span data-k="m${p.id}:${m.id}:${m.status}" class="flex items-center gap-1 text-right text-muted">${COLOR[m.color].icon ? icon(COLOR[m.color].icon, 16, COLOR[m.color].tone) : ""}${COLOR[m.color].label} · ${STATUS[m.status]}</span></li>`).join("")}
        </ul>
        ${mine?.status === "pending" ? `<div class="mt-3 grid grid-cols-2 gap-2"><button data-respond="${p.id}" data-accept="1" class="btn-primary">Me sumo</button><button data-respond="${p.id}" class="btn">No puedo</button></div>` : ""}
        ${p.creator.id === ME.id ? `<button data-del-prop="${p.id}" data-past="${p.date < today() ? 1 : ""}" class="btn-danger mt-3">Borrar propuesta</button>` : ""}
      </li>`;
  };
  const lista = (ps, vacio) => ps.length ? `<ul class="mt-1 divide-y divide-line">${ps.map(tarjeta).join("")}</ul>` : `<p class="mt-3 flex items-center gap-2 rounded-control bg-canvas p-3 text-sm text-muted">${icon("propuestas", 21)}<span>${vacio}</span></p>`;
  v.innerHTML = `
    ${titulo("Propuestas")}
    <div class="split">
    <section class="card">
      <h2 class="h2">Proponer faltar</h2>
      ${f.friends.length ? `
      <form data-new class="mt-3 space-y-3">
        <div class="grid grid-cols-2 gap-2.5">
          <label class="field">Fecha<input class="input" name="date" type="date" required min="${today()}"></label>
          <label class="field">Nota<input class="input" name="note" maxlength="200" placeholder="¿Qué harán?"></label>
        </div>
        <fieldset><legend class="field">Invitar</legend><div class="mt-1.5 flex flex-wrap gap-1.5">${f.friends.map((u) => `
          <label class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-line px-2.5 text-sm font-bold has-[:checked]:border-brand has-[:checked]:bg-soft">
          <input type="checkbox" name="u" value="${u.id}" ${String(u.id) === arg ? "checked" : ""} class="h-4 w-4 accent-brand">${esc(u.display_name)}</label>`).join("")}</div></fieldset>
        <button class="btn-primary w-full">Enviar propuesta</button>
      </form>` : `<p class="muted mt-2">Primero <a href="#amigos" class="link">agrega amigos</a>.</p>`}
    </section>
    <div class="stack">
      <section class="card"><h2 class="h2">Recibidas</h2>${lista(props.filter((p) => p.creator.id !== ME.id), "No hay propuestas todavía.")}</section>
      <section class="card"><h2 class="h2">Enviadas</h2>${lista(props.filter((p) => p.creator.id === ME.id), "Aún no propones un día.")}</section>
    </div></div>`;
  const form = $("[data-new]", v);
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const user_ids = $$("input[name=u]:checked", form).map((i) => Number(i.value));
    if (!user_ids.length) { toast("Elige al menos un amigo", true); return; }
    const r = await api("POST", `/proposals?today=${today()}`, { date: form.date.value, note: form.note.value, user_ids });
    r.warnings.forEach((m) => toast(m, "aviso"));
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
    r.warnings.forEach((m) => toast(m, "aviso"));
    render();
  }));
}

async function refreshBadge() {
  try {
    const props = await api("GET", `/proposals?today=${today()}`, null, { quiet: true });
    const n = props.filter((p) => p.members.some((m) => m.id === ME.id && m.status === "pending")).length;
    const b = $("#badge");
    if (b.textContent !== String(n)) anima(b, { transform: "scale(1.9)" }); // llegó o se respondió una invitación
    b.textContent = n;
    b.classList.toggle("hidden", !n);
  } catch { /* no es crítico */ }
}

// ---------- agenda ----------
// La agenda en el calendario del celular: se suscribe a un enlace .ics secreto y se actualiza sola cada pocas horas
async function calendarDialog(renew = false) {
  const { path } = await api("POST", `/me/calendar${renew ? "?renew=true" : ""}`);
  const url = location.origin + path, webcal = url.replace(/^https?:/, "webcal:");
  openDialog(`
    <div class="p-5">
      ${dlgTitulo("Tu agenda en el celular", "Tus pruebas y entregas aparecen solas en el calendario del celular y se actualizan cada pocas horas.")}
      <div class="mt-4 grid gap-2">
        <a data-cal-ios href="${esc(webcal)}" class="btn-primary">${icon("calendar")}iPhone o Mac (Calendario)</a>
        <a href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener" class="btn">${icon("calendar")}Google Calendar (Android)</a>
        <button data-cal-copy class="btn">${icon("copy", 17)}Copiar enlace</button>
      </div>
      <p class="mt-3 text-sm text-muted">En Android, si se abre la app de Google Calendar y no lo agrega, ábrelo en el navegador. El enlace es privado: quien lo tenga ve tu agenda. <button data-cal-renew class="font-bold text-brand underline">Cambiar enlace</button></p>
    </div>`, (d) => {
    $("[data-cal-copy]", d).onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast("Enlace copiado"); } catch { toast(url); }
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
    <li data-k="e${e.id}" class="flex items-center gap-2.5 py-2">
      <span class="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-soft text-brand">${icon(e.kind === "prueba" ? "exam" : e.kind === "entrega" ? "notas" : "calendar", 19)}</span>
      <div class="min-w-0 flex-1 break-words text-sm"><strong class="block">${esc(e.title)}</strong>
      <p class="text-muted">${KINDS[e.kind]}${e.course_id ? ` · ${esc(courseName(e.course_id))}` : ""}${e.auto ? " · de Phoenix" : ""}</p>
      <p class="font-bold text-brand">${longDate(e.date)}${e.time ? ` · ${e.time}` : ""}</p></div>
      ${e.auto ? "" : `<button data-del="${e.id}" class="btn-icon" aria-label="Borrar ${esc(e.title)}">${icon("trash", 17)}</button>`}</li>`;
  const upcoming = events.filter((e) => e.date >= today()), past = events.filter((e) => e.date < today());
  v.innerHTML = `
    ${titulo("Agenda", { kicker: esc(sem.name), tools: `<button data-cal class="btn">${icon("phone", 19)}En tu celular</button>` })}
    <div class="split">
    <section class="card">
      <h2 class="h2">Agregar prueba o entrega</h2>
      <form class="mt-3 grid grid-cols-2 gap-3">
        <label class="field">Tipo<select class="input" name="kind">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
        <label class="field">Ramo (opcional)<select class="input" name="course_id"><option value="">—</option>${full.courses.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.kind === "L" ? "Lab" : "Teoría"})</option>`).join("")}</select></label>
        <label class="field col-span-2">Título<input class="input" name="title" required maxlength="120" placeholder="Ej: Certamen 2"></label>
        <label class="field">Fecha<input class="input" name="date" type="date" required value="${/^\d{4}-\d{2}-\d{2}$/.test(arg || "") ? arg : ""}"></label>
        <label class="field">Hora (opcional)<input class="input" name="time" type="time"></label>
        <button class="btn-primary col-span-2">Agregar</button>
      </form>
    </section>
    <div class="stack">
    <section class="card"><h2 class="h2">Próximos</h2><ul class="divide-y divide-line">${upcoming.map(item).join("") || `<li class="py-3 text-sm text-muted">Nada por ahora.</li>`}</ul></section>
    ${past.length ? `<details class="card group/pas"><summary class="flex min-h-11 items-center justify-between font-bold">Pasados (${past.length})${icon("down", 18, "group-open/pas:rotate-180")}</summary><ul class="divide-y divide-line">${past.reverse().map(item).join("")}</ul></details>` : ""}
    </div></div>`;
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
// Abre Falven con eso en el # (no viaja al servidor hasta importar), comprimido ("z" + base64url de deflate) si el
// navegador puede: la oferta son cientos de KB de texto. La lectura la hace Falven (READERS): los arreglos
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
const step = (n, html) => `<li class="flex gap-3"><span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-soft text-sm font-extrabold text-brand">${n}</span><div class="pt-0.5 text-sm leading-relaxed">${html}</div></li>`;
const steps = (title, list) => `<h2 class="mt-6 font-display text-xl font-bold">${title}</h2><ol class="mt-3 space-y-4">${list.map((h, i) => step(i + 1, h)).join("")}</ol>`;
const COPY = `<button data-copy class="btn-primary mt-2">${icon("copy", 17)}Copiar código</button>`;
const GO_PHOENIX = `<a href="${PHOENIX}" target="_blank" rel="noopener" class="btn mt-2">Abrir Phoenix${icon("next", 17)}</a>`;
const IN_PHOENIX = "Entra a Phoenix con tu cuenta (sirve cualquier página de Phoenix).";
const CONFIRM = "Se abre Falven con tus faltas y tus notas. La primera vez revisa que cada ramo esté bien elegido y toca <b>Importar</b>; las siguientes se importa solo. ¡Listo!";

function importHelp(v) {
  const bm = "javascript:" + encodeURIComponent(`void (${grabPages})(${JSON.stringify(location.origin)}, ${JSON.stringify(PHOENIX_PAGES)})`);
  const guides = {
    pc: steps("Primera vez: guarda el botón", [
      "Muestra la barra de marcadores de tu navegador: presiona <b>Ctrl + Shift + B</b> (en Mac: <b>Cmd + Shift + B</b>). Aparece una barra debajo de la dirección.",
      `Mantén apretado este botón con el mouse, arrástralo hasta esa barra y suéltalo ahí:<br><a data-bm href="${esc(bm)}" class="btn-primary mt-2">${icon("import", 17)}Importar a Falven</a>
      <p class="mt-3 text-sm text-muted">¿No te deja arrastrarlo? Haz clic derecho en la barra → <b>Agregar página</b> (o <b>Agregar marcador</b>). Como nombre escribe <b>Falven</b> y en la dirección (URL) pega el código que copias aquí:</p>${COPY}`,
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `${IN_PHOENIX}<br>${GO_PHOENIX}`,
      "Haz clic en <b>Importar a Falven</b> en la barra de marcadores.",
      CONFIRM,
    ]),
    android: steps("Primera vez: guarda el botón (en Chrome)", [
      `Toca este botón para copiar el código:<br>${COPY}`,
      "En Chrome toca los <b>tres puntos ⋮</b> (arriba a la derecha) y luego la <b>estrella</b>. Abajo aparece el aviso “Se agregó a favoritos”: toca <b>Editar</b>.<br><span class=\"text-sm text-muted\">Si el aviso se fue: ⋮ → Favoritos → toca ⋮ al lado del favorito → Editar.</span>",
      "En <b>Nombre</b> escribe <b>Falven</b>. En <b>URL</b> borra todo, mantén el dedo presionado y toca <b>Pegar</b>. Vuelve atrás con la flecha: se guarda solo.",
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `En Chrome, ${IN_PHOENIX.charAt(0).toLowerCase() + IN_PHOENIX.slice(1)}<br>${GO_PHOENIX}`,
      "Toca la barra de direcciones (donde va la página web), escribe <b>Falven</b> y toca el favorito con la estrella que aparece en la lista.<br><span class=\"text-sm text-muted\">Ojo: tiene que ser escribiéndolo en la barra. Si lo abres desde la lista de favoritos no funciona.</span>",
      CONFIRM,
    ]),
    iphone: steps("Primera vez: guarda el botón (en Safari)", [
      `Toca este botón para copiar el código:<br>${COPY}`,
      "Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba) → <b>Agregar marcador</b> → <b>Guardar</b>.",
      "Toca el ícono de <b>marcadores</b> (el libro abierto) → <b>Editar</b> (abajo a la derecha) → toca el marcador que acabas de guardar.",
      "Cambia el nombre por <b>Falven</b>. Toca la dirección de abajo, bórrala completa, mantén el dedo presionado y toca <b>Pegar</b>. Toca <b>OK</b>.",
    ]) + steps("Cada vez que quieras actualizar tus faltas y notas", [
      `En Safari, ${IN_PHOENIX.charAt(0).toLowerCase() + IN_PHOENIX.slice(1)}<br>${GO_PHOENIX}`,
      "Toca la barra de direcciones (donde va la página web), escribe <b>Falven</b> y toca el marcador que aparece en la lista.",
      CONFIRM,
    ]),
  };
  const tabs = { pc: "PC", android: "Android", iphone: "iPhone" };
  v.innerHTML = `
    ${titulo("Importar desde Phoenix", { back: "inicio", desc: "Trae tus faltas y tus notas del registro oficial de la ULS sin anotarlas una por una. La primera vez guardas un botón en tu navegador (toma 1 minuto) y después basta con tocarlo estando en Phoenix." })}
    <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[1.4fr_1fr] lg:gap-6">
    <section class="card">
      <h2 class="font-display text-xl font-bold">¿Desde dónde lo vas a usar?</h2>
      <div class="mt-2 grid grid-cols-3 gap-2">${Object.entries(tabs).map(([k, n]) => `
        <button data-dev="${k}" aria-pressed="${k === DEVICE}" class="btn aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand">${n}</button>`).join("")}</div>
      ${Object.entries(guides).map(([k, html]) => `<div data-guide="${k}" class="${k === DEVICE ? "" : "hidden"}">${html}</div>`).join("")}
    </section>
    <div class="stack">
    <section class="rounded-panel border border-line bg-soft p-4 lg:p-5"><h2 class="font-display text-xl font-bold">¿Guardaste el botón antes del 23 de diciembre?</h2><p class="muted mt-1">Bórralo y guárdalo de nuevo: el nuevo también trae la oferta de ramos del próximo semestre, para armar tu horario. Si se llama «Faltapp» y es posterior, sigue funcionando: solo cambió el nombre.</p></section>
    <details class="card group/ayuda">
      <summary class="flex min-h-11 items-center justify-between font-bold">¿No funciona?${icon("down", 18, "group-open/ayuda:rotate-180")}</summary>
      <ul class="mt-3 list-disc space-y-2 pl-5 text-sm">
        <li>Tócalo estando en Phoenix con tu sesión iniciada (si se te cerró, vuelve a entrar).</li>
        <li>Si no pasa nada, el código no quedó pegado completo: repite el paso de pegar. Debe empezar con <b>javascript:</b></li>
        <li>En celular usa <b>Chrome</b> (Android) o <b>Safari</b> (iPhone). En otros navegadores puede no funcionar.</li>
        <li>Si Falven cambió de dirección, borra el botón y guárdalo de nuevo.</li>
        <li>¿Se importó a un ramo equivocado? <button data-forget class="font-bold text-brand underline">Volver a elegir los ramos</button> y vuelve a tocar el marcador.</li>
      </ul>
      <label class="field mt-3">Código del botón (por si el botón Copiar no funciona)<textarea readonly rows="3" class="input font-mono text-sm">${esc(bm)}</textarea></label>
    </details>
    <p class="muted">¿Prefieres no hacerlo? En <a href="#inicio" class="font-bold text-brand">Inicio</a> marcas tus faltas con un toque.</p>
    </div></div>`;
  $$("[data-dev]", v).forEach((b) => (b.onclick = () => {
    $$("[data-dev]", v).forEach((x) => x.setAttribute("aria-pressed", x === b));
    $$("[data-guide]", v).forEach((g) => g.classList.toggle("hidden", g.dataset.guide !== b.dataset.dev));
  }));
  $("[data-forget]", v).onclick = () => { try { localStorage.removeItem(PMAP); } catch { /* sin storage */ } toast("La próxima vez te pregunto a qué ramo va cada uno"); };
  $("[data-bm]", v).onclick = (e) => { e.preventDefault(); toast("Arrástralo a la barra de marcadores: se usa estando en Phoenix"); };
  $$("[data-copy]", v).forEach((b) => (b.onclick = async () => {
    try { await navigator.clipboard.writeText(bm); toast("Código copiado"); } catch {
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
  // Phoenix muestra un semestre a la vez y demora en pasar al siguiente: lo que trae va al de esas fechas, aunque el activo ya sea otro
  const sems = await api("GET", "/semesters"), act = sems.find((s) => s.active);
  const fechas = [...asis.flatMap((r) => [...r.absent, ...r.present]), ...ph.flat().flatMap((r) => r.evals.map((e) => e.date))].filter(Boolean).sort();
  const sem = [act, ...sems].find((s) => s && (!fechas.length || (fechas[0] <= s.end_date && fechas.at(-1) >= s.start_date)));
  if (!sem) {
    const antes = act && fechas.at(-1) < act.start_date;
    if (act) toast(antes ? "Phoenix todavía muestra un semestre anterior: no hay nada que importar" : "Phoenix ya muestra otro semestre: créalo para traer tus faltas y notas", "aviso");
    location.hash = !antes ? "#semestre/nuevo" : d.oferta && ME.career ? "#armar" : "#inicio";
    return;
  }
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
    if (!sem.active) toast(`Phoenix aún muestra ${sem.name}: quedó al día en ese semestre`, "aviso");
    location.hash = items.length ? "#inicio" : "#notas";
  };
  if (rows.every(known) && rows.some((x) => map[x.key])) return run((x) => map[x.key]);
  document.title = "Elige tus ramos · Falven"; // la extensión de Chrome ve que hay que elegir y muestra la pestaña

  const li = (x, i, title, sub) => `
      <li class="py-3">
        <div class="font-bold leading-tight">${title}</div>
        <div class="text-sm ${sub[1] ? "text-bad" : "text-muted"}">${sub[0]}</div>
        <select class="input" data-row="${i}" aria-label="${esc(x.r ? `${x.r.name} ${x.r.section}` : x.rs[0].name)}"><option value="">No importar</option>${x.opts.map(([id, n]) => `
          <option value="${id}" ${(known(x) ? map[x.key] : x.best) === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
      </li>`;
  const list = (title, html) => html && `${rowsA.length && rowsN.length ? `<h2 class="h2 mt-5">${title}</h2>` : ""}<ul class="card mt-2 divide-y divide-line !py-0">${html}</ul>`;
  v.innerHTML = `
    ${titulo("Importar desde Phoenix", { back: "inicio", desc: "Revisa a qué ramo corresponde cada uno. La próxima vez se importa directo, sin preguntar." })}
    <div class="max-w-2xl">
    ${list("Faltas", rowsA.map((x, i) => li(x, i, `${esc(x.r.name)} <span class="text-sm text-muted">${esc(x.r.section)}</span>`,
      [x.r.absent.length ? `Faltas: ${esc(x.r.absent.map(shortDate).join(", "))} · ${x.r.present.length} asistencia${x.r.present.length === 1 ? "" : "s"}` : `Sin faltas · ${x.r.present.length} asistencia${x.r.present.length === 1 ? "" : "s"}`, x.r.absent.length])).join(""))}
    ${list("Notas", rowsN.map((x, i) => {
      const its = phoenixItems(x.rs).items, con = its.filter((e) => e.grade != null);
      return li(x, rowsA.length + i, esc(x.rs[0].name), [`${its.length} evaluacion${its.length === 1 ? "" : "es"} · ${con.length ? `notas: ${con.map((e) => nota(e.grade)).join(", ")}` : "sin notas aún"}`]);
    }).join(""))}
    <button data-import class="btn-primary mt-4 w-full">Importar</button></div>`;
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
    toast("Notificaciones activadas");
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
  on: `<p class="flex items-center gap-1.5 text-sm">${icon("check", 18, "text-brand")}Activadas en este dispositivo.</p>
    <div class="mt-3 flex flex-wrap gap-2"><button data-push-test class="btn">Enviar una de prueba</button><button data-push-off class="btn">Desactivar</button></div>`,
  off: `<p class="muted">Te avisamos de pruebas, de cuando te quedan pocas faltas y de tus amigos, y cada tarde con clases te preguntamos si faltaste.</p>
    <button data-push-on class="btn-primary mt-3">Activar notificaciones</button>`,
  denied: `<p class="text-sm text-bad">Las bloqueaste para Falven. Para activarlas: toca el candado junto a la dirección → <b>Notificaciones</b> → <b>Permitir</b>, y recarga la página.</p>`,
  ios: `<p class="text-sm">En iPhone los avisos solo funcionan si agregas Falven a tu pantalla de inicio:</p>
    <ol class="mt-2 list-decimal space-y-1 pl-5 text-sm"><li>En Safari toca <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
    <li>Toca <b>Agregar a inicio</b> y luego <b>Agregar</b>.</li><li>Abre Falven desde el ícono nuevo, inicia sesión y vuelve aquí para activarlas.</li></ol>`,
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
  $('meta[name="theme-color"]').content = (t || (DARK_OS.matches ? "dark" : "light")) === "dark" ? "#0f1727" : "#f4f7fc";
}
DARK_OS.addEventListener("change", applyTheme);
applyTheme();
const themeCard = () => {
  const cur = store.get("theme") || "auto";
  return `
    <section class="card"><h2 class="h3">${icon("appearance", 21)}Apariencia</h2>
      <div class="mt-3 flex flex-wrap gap-2">${Object.entries(THEMES).map(([k, l]) => `
        <button data-theme-pick="${k}" aria-pressed="${cur === k}" class="${cur === k ? "btn-primary" : "btn"}">${{ light: icon("sun"), dark: icon("moon") }[k] || ""}${l}</button>`).join("")}</div>
      <p class="muted mt-2">Automático usa el modo claro u oscuro de tu dispositivo.</p>
    </section>`;
};
const bindTheme = (v) => $$("[data-theme-pick]", v).forEach((b) => (b.onclick = () => {
  const pick = () => {
    store.set("theme", b.dataset.themePick === "auto" ? null : b.dataset.themePick);
    applyTheme();
    $$("[data-theme-pick]", v).forEach((x) => {
      x.setAttribute("aria-pressed", x === b);
      x.className = x === b ? "btn-primary" : "btn";
    });
  };
  // cambio con fundido suave donde el navegador lo permite
  if (document.startViewTransition && !CALMA.matches) document.startViewTransition(pick);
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
  const col = (inner) => `<div class="relative border-l border-line" style="height:${(fin - ini) * k}px">${inner}</div>`;
  const lineas = horas.map((m) => `<div class="absolute inset-x-0 border-t border-dashed border-line" style="top:${(m - ini) * k}px"></div>`).join("");
  const iniciales = (u) => u.display_name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return `<div class="grid min-w-[540px] overflow-hidden rounded-control border border-line" style="grid-template-columns:44px repeat(${dias},minmax(0,1fr))">
    <div></div>${DAYS.slice(0, dias).map((d) => `<div class="border-b border-line py-1.5 text-center text-sm font-bold">${d}</div>`).join("")}
    ${col(horas.map((m) => `<span class="absolute right-1 -translate-y-1/2 text-[11px] text-muted" style="top:${Math.max(8, (m - ini) * k)}px">${hhmm(m)}</span>`).join(""))}
    ${DAYS.slice(0, dias).map((_, d) => {
      const del = combo.flatMap((x) => x.bl.filter((b) => b.d === d).map((b) => ({ x, b })));
      return col(lineas + del.map(({ x, b }) => {
        // los que se pisan van lado a lado; shortcut: carriles por grupo de choque, una cadena de 3+ topes puede montarse un poco
        const pisa = del.filter((o) => o.b.i < b.f && b.i < o.b.f), n = pisa.length, j = pisa.findIndex((o) => o.b === b);
        const amigos = quien(x.id), t = x.sec[0], otros = pisa.filter((o) => o.b !== b).map((o) => o.x.course.name);
        return `<div data-k="${esc(x.course.code + t + x.bl.indexOf(b))}" data-bloque="${esc(x.id)}" ${n > 1 ? "data-tope" : ""} class="absolute overflow-hidden rounded-control border px-1.5 py-1 text-[11px] leading-tight ${amigos.length ? "pr-6" : ""} ${n > 1 ? "border-2 border-bad" : ""} ${n > 1 ? "bg-bad-soft" : t === "L" ? "border-lab bg-lab-soft" : t === "E" ? "border-line bg-canvas" : "border-brand/30 bg-soft"}" style="top:${(b.i - ini) * k}px;height:${(b.f - b.i) * k - 2}px;left:calc(${(100 * j) / n}% + 2px);width:calc(${100 / n}% - 4px)" title="${esc(`${x.course.name} ${x.sec} · ${hhmm(b.i)}-${hhmm(b.f)}${x.room ? " · " + x.room : ""}${otros.length ? " · tope con " + otros.join(", ") : ""}${amigos.length ? " · con " + amigos.map((u) => u.display_name).join(", ") : ""}`)}">
        <b class="line-clamp-2 font-bold">${esc(x.course.name)}</b><span class="text-muted">${esc(x.sec)}${x.room ? " · " + esc(x.room) : ""}</span>
        ${amigos.length ? `<span class="absolute right-0.5 top-0.5 flex flex-col gap-0.5">${amigos.map((u) => `<span class="grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-on-brand">${esc(iniciales(u))}</span>`).join("")}</span>` : ""}
      </div>`;
      }).join(""));
    }).join("")}
  </div>`;
}

async function armar(v) {
  const { offer, plan, friends } = await api("GET", "/offers/current");
  if (!offer) {
    v.innerHTML = `
      ${titulo("Próximo semestre", { back: "horario" })}
      <section class="card max-w-2xl space-y-2">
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
    ${titulo("Próximo semestre", { back: "horario", desc: `${esc(semestreDe(offer.term))} · oferta de Phoenix del ${shortDate(String(offer.updated_at).slice(0, 10))}. Marca solo los ramos que vas a tomar: aparecen todas las combinaciones de secciones sin topes, con una teoría, un laboratorio y un ejercicio por ramo. Si vas a tomar un ramo aunque choque con otro, márcale «Puede chocar».` })}
    <div class="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(255px,.56fr)_minmax(0,1.44fr)] xl:gap-6">
      <section class="card !py-2" aria-label="Ramos de la oferta">${Object.entries(porNivel).map(([lv, cs]) => `
        <details class="group/niv border-b border-line last:border-0" data-nivel="${esc(lv)}" ${cs.some((c) => st.sel.includes(c.code)) || (!st.sel.length && /º$/.test(lv)) ? "open" : ""}>
          <summary class="flex min-h-11 items-center gap-2 text-sm font-extrabold">${esc(nivel(lv))}<span class="ml-auto text-muted" data-cuenta></span>${icon("down", 16, "text-muted group-open/niv:rotate-180")}</summary>
          ${cs.map((c) => `<div class="flex items-start gap-2 py-1.5"><label class="flex flex-1 cursor-pointer items-start gap-2.5 text-sm"><input type="checkbox" class="mt-0.5 h-5 w-5 shrink-0 accent-brand" data-ramo="${esc(c.code)}" ${st.sel.includes(c.code) ? "checked" : ""}>
            <span>${esc(c.name)}<span class="block text-sm text-muted">${c.sections.map((x) => esc(x.sec)).join(" · ")}</span></span></label>
            <label class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-sm ${st.sel.includes(c.code) ? "" : "hidden"}" data-choca-de="${esc(c.code)}"><input type="checkbox" class="accent-bad" data-choca="${esc(c.code)}" ${st.choca.includes(c.code) ? "checked" : ""}>Puede chocar</label></div>`).join("")}
        </details>`).join("")}
      </section>
      <section class="card" data-resultado aria-live="polite"></section>
    </div>`;

  const cuentas = () => $$("[data-nivel]", v).forEach((d) => {
    const n = $$("[data-ramo]:checked", d).length;
    $("[data-cuenta]", d).textContent = n ? `${n} marcado${n > 1 ? "s" : ""}` : "";
  });
  const pintar = () => deslizar($("[data-resultado]", v), dibujar); // de una opción a otra se ve qué bloques cambian de lugar
  const dibujar = () => {
    const gs = grupos(offer.courses, st.sel), out = $("[data-resultado]", v);
    const combos = combinar(gs, new Set(st.choca.filter((x) => st.sel.includes(x)))).map((c) => ({ c, m: metricas(c), k: c.reduce((n, x) => n + quien(x.id).length, 0), id: c.map((x) => x.id).sort().join() }));
    combos.sort((ORDEN[st.orden] || ORDEN.ventanas)[0]);
    st.idx = Math.min(st.idx, Math.max(0, combos.length - 1));
    guardar();
    if (!st.sel.length) { out.innerHTML = `<div class="py-6 text-center text-muted">Marca tus ramos y aquí aparece tu semana.</div>`; return; }
    if (!combos.length) {
      const topes = gs.flatMap((a, i) => gs.slice(i + 1).filter((b) => b.c !== a.c && a.secs.every((x) => b.secs.every((y) => choque(x.bl, y.bl)))).map((b) => [a, b]));
      out.innerHTML = `<div><h2 class="h2">Ningún horario calza</h2><p class="muted mt-1">${topes.length ? "Estos ramos chocan en todas sus secciones:" : "Chocan entre varios a la vez: prueba quitando uno."} Si igual vas a tomar los dos, márcale «Puede chocar» a uno.</p>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">${topes.map(([a, b]) => `<li>${esc(a.c.name)} (${TIPO[a.t]}) con ${esc(b.c.name)} (${TIPO[b.t]})</li>`).join("")}</ul></div>`;
      return;
    }
    const { c, m, k, id } = combos[st.idx], mia = id === saved;
    const conTopes = combos.some((o) => o.m.topes);
    const varios = new Set(gs.filter((g) => g.secs.length > 1).map((g) => g.c.code + g.t));
    out.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div><h2 class="h2" data-cuantos>${combos.length}${combos.length >= 5000 ? "+" : ""} horario${combos.length > 1 ? "s" : ""} posible${combos.length > 1 ? "s" : ""}</h2>
          <p class="muted">Opción ${st.idx + 1}: ${m.dias} días · ${m.ventanas} ventana${m.ventanas === 1 ? "" : "s"} · de ${hhmm(m.entrada)} a ${hhmm(m.salida)}${friends.length ? ` · ${k} con amigos` : ""}${m.topes ? ` · <b class="text-bad" data-topes>${m.topes} tope${m.topes > 1 ? "s" : ""}</b>` : ""}</p></div>
        <label class="field w-full sm:w-56">Ordenar por<select class="input" data-orden>${Object.entries(ORDEN).filter(([o]) => (o !== "amigos" || friends.length) && (o !== "topes" || conTopes)).map(([o, [, l]]) => `<option value="${o}" ${o === st.orden ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <button class="btn-icon" aria-label="Anterior" data-mover="-1" ${combos.length < 2 ? "disabled" : ""}>${icon("prev")}</button>
        <span class="min-w-[5.5em] text-center text-sm font-bold">${st.idx + 1} de ${combos.length}</span>
        <button class="btn-icon" aria-label="Siguiente" data-mover="1" ${combos.length < 2 ? "disabled" : ""}>${icon("next")}</button>
      </div>
      <div class="mt-3 overflow-x-auto">${grillaSemana(c, quien)}</div>
      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <button class="btn-primary" data-elegir ${mia ? "disabled" : ""}>${mia ? `${icon("check")}Es tu elección` : "Elegir esta opción"}</button>
        <button class="btn" data-crear>Crear semestre con este horario</button>
      </div>
      <p class="muted mt-1">${mia ? "Tus amigos ven esta opción." : "Al elegirla, tus amigos de Falven la ven y pueden coincidir contigo."}</p>
      ${friends.length ? `<section class="mt-5 border-t border-line pt-4"><h2 class="h3">Lo que eligieron tus amigos</h2><ul class="mt-2 divide-y divide-line">${friends.map((f) => {
        const n = c.filter((x) => f.sections.includes(x.id)).length;
        return `<li class="flex items-center gap-2 py-2 text-sm">${avatar(f, "sm")}<span class="flex-1">${esc(f.display_name)}</span><span class="text-muted">${n ? `${n} clase${n > 1 ? "s" : ""} juntos` : "Sin clases juntos"}</span></li>`;
      }).join("")}</ul></section>` : ""}
      ${combos.length > 1 ? `<section class="mt-5 overflow-x-auto border-t border-line pt-4"><h2 class="h3">Todas las opciones${combos.length > 30 ? " (primeras 30)" : ""}</h2>
        <table class="mt-2 w-full text-sm"><thead class="text-left text-sm text-muted"><tr><th class="py-1">#</th><th>Días</th><th>Ventanas</th><th>Horario</th>${friends.length ? "<th>Amigos</th>" : ""}${conTopes ? "<th>Topes</th>" : ""}<th>Lo que cambia</th></tr></thead>
        <tbody>${combos.slice(0, 30).map((o, i) => `<tr data-opcion="${i}" class="cursor-pointer border-t border-line ${i === st.idx ? "bg-soft" : ""}"><td class="py-1.5">${i + 1}${o.id === saved ? icon("check", 15, "ml-1 inline text-brand") : ""}</td><td>${o.m.dias}</td><td>${o.m.ventanas}</td><td>${hhmm(o.m.entrada)}–${hhmm(o.m.salida)}</td>${friends.length ? `<td>${o.k}</td>` : ""}${conTopes ? `<td class="${o.m.topes ? "font-bold text-bad" : ""}">${o.m.topes}</td>` : ""}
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
  document.body.toggleAttribute("data-sesion", !!token);
  const seccion = { armar: "horario", semestre: "inicio", importar: "inicio" }[route] || route; // pantallas que cuelgan de una del menú
  $$("#nav [data-route]").forEach((a, i) => {
    if (a.dataset.route !== seccion) return a.removeAttribute("aria-current");
    a.setAttribute("aria-current", a.dataset.route === route ? "page" : "true");
    $("#nav").style.setProperty("--i", i); // la marca se desliza hasta aquí
  });
  const v = $("#view"), changed = route !== shown, seq = ++renderSeq;
  // entre pestañas de la barra, la nueva pantalla entra desde el lado de la pestaña tocada; si no, entra desde abajo
  const order = $$("#nav [data-route]").map((a) => a.dataset.route), a = order.indexOf(shown), b = order.indexOf(route);
  const dir = a < 0 || b < 0 ? "" : b < a ? "-l" : b > a ? "-r" : "";
  document.title = "Falven";
  // respuesta al tiro al tocar: la pantalla anterior se corre hacia el otro lado y se desenfoca mientras carga la nueva
  if (changed && shown) { v.classList.remove("leaving", "leaving-l", "leaving-r"); v.classList.add("leaving" + dir); }
  try {
    if (token) ME = await api("GET", "/me"); // con copia guardada no espera, y así sigue lo que diga el servidor
    $("#hdr").innerHTML = ME ? `<a href="#perfil" aria-label="Tu perfil" class="block rounded-full">${avatar(ME)}</a>` : "";
    $("#me").innerHTML = ME ? `<a href="#perfil" class="flex min-h-11 items-center gap-2.5 rounded-control p-1 text-sm leading-tight hover:bg-soft">${avatar(ME)}<span class="min-w-0 break-words"><b class="block font-extrabold">${esc(ME.display_name)}</b><span class="text-muted">@${esc(ME.username)}</span></span></a>` : "";
    // cada pantalla se arma aparte y entra solo si sigue siendo la última pedida: una más lenta no pisa a la nueva
    const box = document.createElement("div");
    await routes[route](box, arg);
    if (seq !== renderSeq || !box.childNodes.length) return; // otra pantalla en camino, o esta redirigió
    if (changed) v.replaceChildren(box); else deslizar(v, () => v.replaceChildren(box));
    edited = false;
    if (ME) { refreshBadge(); syncPush(); }
    // === false: una copia guardada de antes no trae el dato. Y la copia puede ser de antes de crear el código (en este
    // u otro aparato): se confirma con el servidor antes de exigirlo
    if (ME?.has_recovery === false && !$("#dlg").open) {
      request("GET", "/me", null, { quiet: true }).then((me) => { if (me.has_recovery === false && !$("#dlg").open) requireRecovery(); }, () => {});
    }
  } catch (e) {
    console.warn(e); // el error ya se mostró como toast
    if (changed && token && seq === renderSeq) { // si no, quedaría la pantalla anterior, o nada
      v.innerHTML = `
        <section class="card mx-auto max-w-md text-center"><h1 class="h2">No pudimos cargar esta pantalla</h1>
          <p class="muted mt-2">Puede ser tu conexión: cuando vuelva, se carga sola.</p>
          <button data-reintentar class="btn-primary mt-4">Reintentar</button></section>`;
      $("[data-reintentar]", v).onclick = render;
      edited = false;
    }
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
  const parte = arg && document.getElementById(arg); // #inicio/fuiste: la pantalla y a qué parte de ella ir
  if (parte) { parte.scrollIntoView(); history.replaceState(null, "", "#" + route); } // una sola vez: al refrescar no vuelve a saltar
}

$("#view").addEventListener("input", () => { edited = true; });
addEventListener("hashchange", () => { closeDialog(); render(); });
addEventListener("online", () => { tocado = null; if (!edited) render(); }); // se actualiza sola: ningún botón queda esperando
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
