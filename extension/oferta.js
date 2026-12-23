// Corre en el mundo de la página de Phoenix (no en el aislado de la extensión), porque seguir los enlaces de la oferta
// necesita que el clic corra el código del propio Phoenix y poder interceptar el envío de su formulario. Lo pide
// content.js por postMessage y le devuelve, por cada fila con enlace, [índice de la fila, filas del detalle].
const rowsOf = (doc) => [...doc.querySelectorAll("tr")].map((tr) => [tr.className, [...tr.children].map((td) => td.querySelector("table") ? ["", "", td.colSpan, 1]
  : [td.textContent.trim(), [td, ...td.querySelectorAll("[class]")].map((e) => e.className).join(" ").trim(), td.colSpan, 0])]);

async function docOf(r) {
  const doc = new DOMParser().parseFromString(new TextDecoder(/charset=([\w-]+)/i.exec(r.headers.get("content-type"))?.[1] || "utf-8").decode(await r.arrayBuffer()), "text/html");
  doc.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  return doc;
}

async function follow(url) {
  const fr = document.createElement("iframe");
  fr.style.display = "none";
  fr.src = url;
  document.body.append(fr);
  await new Promise((ok) => (fr.onload = ok));
  const w = fr.contentWindow, orig = w.HTMLFormElement.prototype.submit, out = [];
  for (const [i, tr] of [...fr.contentDocument.querySelectorAll("tr")].entries()) {
    const a = tr.querySelector("a[onclick]");
    if (!a) continue;
    let sent = null;
    w.HTMLFormElement.prototype.submit = function () { sent = [this.action, this.method, new URLSearchParams(new FormData(this))]; };
    a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
    w.HTMLFormElement.prototype.submit = orig;
    if (sent) out.push([i, rowsOf(await docOf(await fetch(sent[0], { method: sent[1] || "post", body: sent[2] })))]);
  }
  fr.remove();
  return out;
}

addEventListener("message", async (e) => {
  if (e.source !== window || e.data?.faltapp !== "seguir") return;
  const rows = await follow(e.data.url).catch(() => []);
  postMessage({ faltapp: "seguido", id: e.data.id, rows }, location.origin);
});
