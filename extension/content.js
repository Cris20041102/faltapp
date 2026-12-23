// Corre en cada página de Phoenix. Como el marcador, solo COPIA las páginas (filas de tablas: clases de la fila y por
// celda [texto, clases de la celda y sus íconos, colspan, 1 si trae otra tabla]); la lectura la hace Faltapp.
// Una página con etiqueta ([dirección, "Etiqueta"]) copia solo esa fila: nada más de la página. Con un tercer valor true
// también sigue sus enlaces (la oferta: un detalle por ramo), cada 12 h; eso lo hace oferta.js en el mundo de la página.
const PAGES = { asistencia: "/modulos/bitacora/alumnos/informacion/fx_informacion_asistencia.php", notas: "/modulos/bitacora/alumnos/informacion/fx_informacion_nota.php",
  carrera: ["/modulos/bitacora/alumnos/informacion/fx_informacion_hoja_vida.php", "Año Ingreso - Carrera"],
  oferta: ["/modulos/bitacora/alumnos/informacion/fx_informacion_ofertas.php", "", true] };

const seguir = (url) => new Promise((ok) => {
  const id = Math.random().toString(36).slice(2);
  const fin = (rows) => { removeEventListener("message", on); ok(rows); };
  const on = (e) => { if (e.source === window && e.data?.faltapp === "seguido" && e.data.id === id) fin(Array.isArray(e.data.rows) ? e.data.rows : []); };
  addEventListener("message", on);
  postMessage({ faltapp: "seguir", id, url }, location.origin);
  setTimeout(() => fin([]), 120e3);
});

async function snap(url, label, follow) {
  const r = await fetch(new URL(url, location.href));
  if (!r.ok || r.redirected) return []; // sin sesión Phoenix manda al login
  const doc = new DOMParser().parseFromString(new TextDecoder(/charset=([\w-]+)/i.exec(r.headers.get("content-type"))?.[1] || "utf-8").decode(await r.arrayBuffer()), "text/html");
  doc.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  if (label) {
    const l = [...doc.querySelectorAll("label")].find((x) => x.textContent.trim().startsWith(label));
    return l ? [["", [[(l.closest(".row") || l.parentElement).textContent.replace(/\s+/g, " ").trim(), "", 1, 0]]]] : [];
  }
  const rows = [...doc.querySelectorAll("tr")].map((tr) => [tr.className, [...tr.children].map((td) => td.querySelector("table") ? ["", "", td.colSpan, 1]
    : [td.textContent.trim(), [td, ...td.querySelectorAll("[class]")].map((e) => e.className).join(" ").trim(), td.colSpan, 0])]);
  if (!follow) return rows;
  const out = { rows, titles: [...doc.querySelectorAll("h1,h2,h3,h4,h5,.card-header")].map((e) => e.textContent.replace(/\s+/g, " ").trim()).filter(Boolean), follow: [] };
  const key = "faltapp:" + url; // la misma marca que usa el marcador: si uno siguió hace poco, el otro no repite
  if (Date.now() - (+localStorage.getItem(key) || 0) < 12 * 3600e3) return out;
  out.follow = await seguir(url);
  if (out.follow.length) localStorage.setItem(key, String(Date.now()));
  return out;
}

(async () => {
  if (!(await chrome.runtime.sendMessage({ type: "due" }))) return; // ya se importó hace poco
  const pages = {};
  for (const [k, page] of Object.entries(PAGES)) pages[k] = await snap(...[].concat(page)).catch(() => []);
  if (Object.values(pages).some((rows) => (rows.rows || rows).length)) chrome.runtime.sendMessage({ type: "import", portal: location.host, pages });
})();
