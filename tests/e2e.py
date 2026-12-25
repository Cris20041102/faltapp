"""E2E con Playwright. Uso: python tests/e2e.py  (no lo corre pytest)."""
import base64
import http.server
import json
import urllib.parse
import os
import re
import signal
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
os.environ["PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS"] = "1"  # que context.route vea también lo que pide el service worker
PORT = 8765
URL = f"http://127.0.0.1:{PORT}"


PHX = "https://phoenix.cic.userena.cl/modulos/bitacora/alumnos/informacion/"


def pausar(srv, si):
    """Congela o reanuda el servidor, como Render dormido (Windows no tiene SIGSTOP/SIGCONT)."""
    if sys.platform != "win32":
        srv.send_signal(signal.SIGSTOP if si else signal.SIGCONT)
        return
    import ctypes
    nt = ctypes.WinDLL("ntdll")
    fn = nt.NtSuspendProcess if si else nt.NtResumeProcess
    fn.argtypes = [ctypes.c_void_p]
    assert fn(int(srv._handle)) == 0


def esperar(pg, js, seconds=5):
    """Espera a que la expresión se cumpla (wait_for_function usa eval(), que la política de seguridad de index.html bloquea)."""
    for _ in range(seconds * 20):
        if pg.evaluate(js):
            return
        pg.wait_for_timeout(50)
    raise AssertionError(js)


def new_tab(page):
    with page.expect_popup() as pop:
        page.evaluate("window.open('about:blank')")
    return pop.value


def run_bookmark(page, href, asistencia, notas, oferta=False):
    """Simula Phoenix (en latin-1, como el real) y toca el marcador desde otra página de Phoenix: trae las dos solo.
    Con oferta, también la lista de la oferta académica: cada enlace envía el formulario (POST) y responde su detalle."""
    files = {"fx_informacion_asistencia.php": asistencia, "fx_informacion_nota.php": notas, "fx_informacion_hoja_vida.php": "phoenix_hoja_vida_demo.html",
             "fx_informacion_ofertas.php": "phoenix_oferta_demo.html" if oferta else None}

    def phoenix(route):
        f = files.get(route.request.url.split("/")[-1])
        if oferta and route.request.method == "POST" and route.request.url.endswith("fx_informacion_accion.php"):
            f = "phoenix_oferta_%s.html" % urllib.parse.parse_qs(route.request.post_data)["id_oferta"][0]
        html = (ROOT / "tests" / "fixtures" / f).read_text(encoding="utf-8") if f else "<!doctype html><title>Phoenix</title><p>Inicio"
        route.fulfill(body=html.encode("cp1252", errors="replace"), headers={"content-type": "text/html; charset=iso8859-1"})
    page.unroute("https://phoenix.cic.userena.cl/**")
    page.route("https://phoenix.cic.userena.cl/**", phoenix)
    page.goto(PHX + "fx_informacion_principal.php")
    page.evaluate("() => { " + urllib.parse.unquote(href.removeprefix("javascript:")) + "; }")
    page.wait_for_url(URL + "/**")


def wait_notification(pg, title, seconds=5):
    """Espera a que el service worker muestre un aviso con ese título (evaluate sí espera promesas; wait_for_function no)."""
    for _ in range(seconds * 4):
        if title in pg.evaluate("navigator.serviceWorker.ready.then((r) => r.getNotifications()).then((n) => n.map((x) => x.title))"):
            return
        pg.wait_for_timeout(250)
    raise AssertionError(f"No se mostró el aviso {title!r}")


def sw_takeover(browser):
    """Con la app abierta y una versión vieja del service worker (sin avisos), la nueva debe tomar el control sola.
    Antes quedaba "esperando" y los avisos llegaban a la vieja, que no los mostraba."""
    import functools
    import http.server
    import shutil
    import threading
    root = Path(tempfile.mkdtemp())
    for f in (ROOT / "static").iterdir():
        shutil.copy(f, root)
    (root / "index.html").write_text('<!doctype html><script>navigator.serviceWorker.register("/sw.js")</script>')
    (root / "sw.js").write_text("self.addEventListener('fetch', () => {});")  # la "versión vieja"
    os.utime(root / "sw.js", (time.time() - 3600,) * 2)  # fecha anterior: si no, el servidor responde 304 y no ve el cambio
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8766), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:8766"
    try:
        ctx = browser.new_context()
        ctx.grant_permissions(["notifications"], origin=url)
        pg = ctx.new_page()
        pg.goto(url)
        pg.evaluate("navigator.serviceWorker.ready.then(() => 1)")
        pg.reload()
        pg.wait_for_function("navigator.serviceWorker.controller !== null")
        shutil.copy(ROOT / "static" / "sw.js", root / "sw.js")  # se publica la versión nueva
        pg.reload()
        pg.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update())")
        pg.wait_for_timeout(2000)
        cdp = ctx.new_cdp_session(pg)
        regs = []
        cdp.on("ServiceWorker.workerRegistrationUpdated", lambda e: regs.extend(e["registrations"]))
        cdp.send("ServiceWorker.enable")
        pg.wait_for_timeout(500)
        cdp.send("ServiceWorker.deliverPushMessage", {"origin": url, "registrationId": regs[0]["registrationId"], "data": '{"title": "Hola"}'})
        wait_notification(pg, "Hola")
        ctx.close()
    finally:
        srv.shutdown()


def fake_resend(mails):
    """Resend simulado: guarda cada correo que la app manda (nada sale a internet)."""
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_POST(self):
            mails.append(json.loads(self.rfile.read(int(self.headers["content-length"]))))
            self.send_response(200)
            self.send_header("content-type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"id": "e2e"}')

        def log_message(self, *args):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8767), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def mail_link(mails, to, kind):
    """El enlace del último correo de ese tipo enviado a `to` (el de cambiar la contraseña sale en segundo plano)."""
    for _ in range(100):
        for m in reversed(mails):
            found = re.search(rf"http\S+#{kind}/\S+", m["text"])
            if m["to"] == [to] and found:
                return found.group(0)
        time.sleep(0.1)
    raise AssertionError(f"no llegó el correo de {kind} a {to}: {mails}")


def servidor(port, **extra):
    """Falven con una base SQLite nueva, ya respondiendo. Devuelve el proceso y la ruta de la base."""
    db = Path(tempfile.mkdtemp()) / "e2e.db"
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{db}", "FALTAPP_NO_HOLIDAYS": "1", "RESEND_API_KEY": "re_e2e",
           "PUBLIC_URL": f"http://127.0.0.1:{port}", **extra}
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, env=env, check=True, capture_output=True)
    exe = sys.executable
    if sys.platform == "win32":  # el python de .venv solo lanza otro proceso: se abre el de verdad para poder pausarlo
        exe, env["__PYVENV_LAUNCHER__"] = sys._base_executable, sys.executable
    srv = subprocess.Popen([exe, "-m", "uvicorn", "app.main:app", "--port", str(port)], cwd=ROOT, env=env,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        try:
            httpx.get(f"http://127.0.0.1:{port}")
            break
        except httpx.HTTPError:
            time.sleep(0.1)
    return srv, db


def contexto(b, fecha="2026-10-20", ancho=390):
    """Navegador aparte en un día fijo (por defecto a mitad del semestre 2026-2): la prueba da lo mismo cuando se corra."""
    c = b.new_context(viewport={"width": ancho, "height": 844})
    c.clock.set_fixed_time(f"{fecha}T12:00:00")
    return c


def main():
    mails = []
    resend = fake_resend(mails)
    srv, db = servidor(PORT, RESEND_URL="http://127.0.0.1:8767/emails")
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(channel="chromium")  # Chromium completo: el "headless shell" no soporta notificaciones
            page = contexto(b).new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.context.on("console", lambda m: errors.append(m.text) if "Content Security Policy" in m.text else None)
            page.goto(URL)

            page.get_by_role("button", name="Crear cuenta").first.click()
            page.get_by_label("Usuario").fill("cristian")
            page.get_by_label("Nombre").fill("Cristian")
            page.get_by_label("Contraseña").fill("secreto1")
            page.get_by_role("button", name="Crear cuenta").last.click()
            # el código de recuperación se muestra una sola vez, antes de entrar
            expect(page.locator("[data-recovery-code]")).to_have_text(re.compile(r"^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$"))
            code = page.locator("[data-recovery-code]").inner_text()
            page.get_by_role("button", name="Ya lo guardé").click()

            page.get_by_label("Calendario").select_option(label="Universidad de La Serena · 2º semestre 2026")
            expect(page.get_by_label("Inicio")).to_have_value("2026-08-10")
            expect(page.get_by_label("Término")).to_have_value("2026-12-04")
            page.get_by_role("button", name="Crear semestre").click()
            page.wait_for_url("**/#horario")
            page.get_by_role("button", name="Miércoles", exact=True).click()  # en el celular se ve un día a la vez
            expect(page.get_by_role("button", name="Agregar clase el Miércoles")).to_be_visible()
            expect(page.get_by_role("button", name="Agregar clase el Jueves")).to_be_hidden()
            page.set_viewport_size({"width": 1366, "height": 850})  # el horario completo, en PC
            expect(page.locator("#me")).to_contain_text("@cristian")
            expect(page.get_by_role("button", name="Agregar clase el Jueves")).to_be_visible()
            page.goto(URL + "/#semestre")
            expect(page.get_by_text("Receso Fiestas Patrias")).to_have_count(4)  # 14 al 17/09

            page.goto(URL + "/#horario")
            page.get_by_label("Subir PDF de horario ULS").set_input_files(str(ROOT / "tests" / "fixtures" / "horario_uls_demo.pdf"))
            expect(page.get_by_text("Progr. Avanzada").first).to_be_visible()
            expect(page.locator("[data-slot]")).to_have_count(7)  # 5 ramos; Eva. de Proyec. y BD Lab con 2 bloques
            expect(page.get_by_text("Choca con")).to_have_count(4)  # 2 topes: jueves 11:30 y viernes 09:45

            # topes en Inicio (1 de octubre): elegir a cuál ir, cambiar, deshacer, o turnarse
            tc = contexto(b, "2026-10-01")
            tp = tc.new_page()
            tp.on("pageerror", lambda e: errors.append(str(e)))
            tp.goto(URL)
            tp.evaluate("t => localStorage.setItem('token', t)", page.evaluate("localStorage.getItem('token')"))
            tp.goto(URL + "/?r=1#inicio")
            jue = tp.locator("[data-tope]").filter(has_text="Jueves 11:30")
            expect(tp.locator("[data-tope]")).to_have_count(2)
            expect(jue).to_contain_text("¿A cuál vas?")
            expect(jue.get_by_role("button", name="Voy a Inv. de Oper. I")).to_contain_text("Reprobarías Bas. de Datos I")  # su único bloque
            jue.get_by_role("button", name="Voy a Inv. de Oper. I").click()
            expect(jue).to_contain_text("Vas a Inv. de Oper. I; Bas. de Datos I cuenta como falta")
            expect(jue.get_by_role("button", name="Voy a Inv. de Oper. I")).to_have_attribute("aria-pressed", "true")
            tp.screenshot(path=str(ROOT / "e2e-tope.png"))
            jue.get_by_role("button", name="Voy a Bas. de Datos I").click()  # cambia de opinión
            expect(jue).to_contain_text("Vas a Bas. de Datos I; Inv. de Oper. I cuenta como falta")
            jue.get_by_role("button", name="Voy a Bas. de Datos I").click()  # tocar la elegida la deshace
            expect(jue).to_contain_text("¿A cuál vas?")
            expect(tp.locator("[data-course]").filter(has_text="Inv. de Oper. I")).not_to_contain_text("planeas")
            vie = tp.locator("[data-tope]").filter(has_text="Viernes 09:45")
            vie.get_by_role("button", name="Me turno entre los dos").click()
            expect(vie).to_contain_text("Te turnas")
            tc.close()

            for _ in range(5):  # se borran para seguir con un horario conocido
                n = page.locator("[data-slot]").count()
                page.locator("[data-slot]").first.click()
                page.get_by_role("button", name="Eliminar el ramo completo").click()
                page.get_by_role("button", name="¿Seguro?").click()
                expect(page.locator("#dlg")).not_to_have_attribute("open", "")
                expect(page.locator("[data-slot]")).not_to_have_count(n)  # esperar que se refresque: si no, se toca el ramo recién borrado
            expect(page.locator("[data-slot]")).to_have_count(0)
            page.get_by_role("button", name="Agregar clase el Miércoles").click()
            page.get_by_label("Nombre del ramo").fill("Bases de Datos")
            page.get_by_label("Tipo").select_option("L")
            expect(page.get_by_label("% mínimo")).to_have_value("70")
            page.get_by_label("Desde").fill("09:45")
            page.get_by_label("Hasta").fill("11:15")
            page.get_by_role("button", name="Guardar").click()
            expect(page.get_by_text("Bases de Datos").first).to_be_visible()

            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(URL + "/#inicio")
            card = page.locator("[data-course]").filter(has_text="Bases de Datos")
            expect(card.locator("[data-quedan]")).to_have_text("4")
            expect(page.locator("[data-career-banner]")).to_be_visible()  # aún sin carrera: se la invita a importar
            day = page.locator('[data-date="2026-10-07"]')

            def show_day():  # navegar hasta octubre, venga de donde venga "hoy"
                for _ in range(12):
                    if day.count():
                        return
                    page.locator("[data-month-next]" if page.locator("[data-date]").first.get_attribute("data-date") < "2026-10" else "[data-month-prev]").click()
            show_day()
            day.click()
            # antes de marcar se ve cómo queda el ramo con una falta más
            expect(page.locator("#dlg [data-if-skip]")).to_have_text(re.compile(r"^Si falta(s|ste), te quedan 3 faltas$"))
            # después de un cambio la pantalla espera al servidor: nunca vuelve a dibujarse con el dato de antes (4)
            page.evaluate("""() => { window.__q = []; new MutationObserver(() => window.__q.push(document.querySelector("[data-quedan]")?.textContent))
              .observe(document.querySelector("#view"), { childList: true }); }""")
            page.get_by_role("button", name="Faltar todo el día").click()
            expect(card.locator("[data-quedan]")).to_have_text("3")
            assert set(page.evaluate("window.__q")) == {"3"}, page.evaluate("window.__q")
            # «Deshacer» en el aviso deja el día como estaba, tanto al marcar como al quitar
            page.get_by_role("button", name="Deshacer", exact=True).click()
            expect(card.locator("[data-quedan]")).to_have_text("4")
            day.click()
            page.get_by_role("button", name="Faltar todo el día").click()
            expect(card.locator("[data-quedan]")).to_have_text("3")
            day.click()
            expect(page.locator("#dlg [data-if-skip]")).to_have_count(0)  # ya está marcada: no hay nada que advertir
            page.get_by_role("button", name="Quitar faltas").click()
            expect(card.locator("[data-quedan]")).to_have_text("4")
            page.get_by_role("button", name="Deshacer", exact=True).last.click()  # el aviso más nuevo (el anterior puede seguir a la vista)
            expect(card.locator("[data-quedan]")).to_have_text("3")
            page.screenshot(path=str(ROOT / "e2e.png"), full_page=True)

            # perfil: estado, descripción, color, foto
            page.locator("#hdr a").click()
            page.get_by_label("Estado").fill("Probando Falven")
            page.get_by_label("Descripción").fill("Hola, soy de prueba")
            page.get_by_label("Coral").check()
            page.get_by_role("button", name="Guardar perfil").click()
            expect(page.locator("[data-card]").get_by_text("Probando Falven")).to_be_visible()
            png = Path(tempfile.mkdtemp()) / "yo.png"
            png.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
            page.get_by_label("Cambiar foto").set_input_files(str(png))
            expect(page.locator("#hdr img")).to_be_visible()

            # apariencia: sigue el modo del dispositivo y se puede fijar a mano (queda guardado)
            bg = lambda c: esperar(page, f"getComputedStyle(document.documentElement).backgroundColor === '{c}'")
            noche, claro = "rgb(15, 23, 39)", "rgb(244, 247, 252)"
            expect(page.get_by_role("button", name="Automático")).to_have_attribute("aria-pressed", "true")
            page.emulate_media(color_scheme="dark")
            bg(noche)
            page.emulate_media(color_scheme="light")
            bg(claro)
            page.get_by_role("button", name="Oscuro").click()
            bg(noche)  # elegido a mano manda sobre el dispositivo
            page.reload()
            expect(page.get_by_role("button", name="Oscuro")).to_have_attribute("aria-pressed", "true")
            bg(noche)
            # las opciones de un <select> con fondo y texto propios (si no, en Windows salen blanco sobre blanco)
            opt = lambda fondo, texto: esperar(page,
                f"(o => getComputedStyle(o).backgroundColor === '{fondo}' && getComputedStyle(o).color === '{texto}')(document.querySelector('select option'))")
            opt("rgb(23, 36, 58)", "rgb(237, 244, 255)")
            page.get_by_role("button", name="Automático").click()
            bg(claro)
            opt("rgb(252, 253, 255)", "rgb(20, 40, 68)")
            expect(page.locator("html")).not_to_have_attribute("data-theme", "dark")

            # importar desde Phoenix con el marcador; en los días que Phoenix registró, manda Phoenix
            page.goto(URL + "/#importar")
            expect(page.get_by_role("button", name="PC")).to_have_attribute("aria-pressed", "true")  # Linux = PC
            page.get_by_role("button", name="iPhone").click()
            expect(page.locator("[data-guide=iphone]").get_by_text("Agregar marcador")).to_be_visible()
            expect(page.locator("[data-bm]")).to_be_hidden()
            iphone = b.new_context(user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1").new_page()
            iphone.goto(URL)
            iphone.evaluate("t => localStorage.setItem('token', t)", page.evaluate("localStorage.getItem('token')"))
            iphone.goto(URL + "/?r=1#importar")
            expect(iphone.get_by_role("button", name="iPhone")).to_have_attribute("aria-pressed", "true")
            iphone.close()
            href = page.locator("[data-bm]").get_attribute("href")
            imp = new_tab(page)  # otra pestaña del mismo navegador, como Phoenix
            imp.on("pageerror", lambda e: errors.append(str(e)))
            run_bookmark(imp, href, "phoenix_demo.html", None)  # aún sin notas publicadas
            expect(imp.locator("h2", has_text="Notas")).to_have_count(0)
            expect(imp.get_by_label("Bases de Datos I [L-1]").locator("option:checked")).to_have_text("Bases de Datos (Lab)")
            expect(imp.get_by_label("Bases de Datos I [T-1]").locator("option:checked")).to_have_text("No importar")
            expect(imp.get_by_label("Ciberseguridad Avanzada [L-1]").locator("option:checked")).to_have_text("No importar")
            expect(imp.get_by_text("3 asistencias")).to_be_visible()  # la ausencia justificada (−) cuenta como asistencia
            imp.get_by_role("button", name="Importar").click()
            imp.wait_for_url("**/#inicio")
            expect(imp.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")).to_have_text("2")
            expect(imp.locator("[data-course]").filter(has_text="Bases de Datos")).to_contain_text("Justificadas: 2/09")

            # un marcador antiguo (leía dentro de Phoenix) sigue importando, pero pide renovarlo
            old = {"asistencia": [{"name": "Bases de Datos I", "section": "[L-1]", "absent": ["2026-08-19", "2026-08-26"],
                                   "present": ["2026-08-12", "2026-09-02", "2026-10-07"], "justified": ["2026-09-02"]}], "v": 3}
            imp.goto(URL + "/#importar/" + urllib.parse.quote(json.dumps(old)))
            expect(imp.get_by_text("Tu marcador de Phoenix está desactualizado")).to_be_visible()
            imp.wait_for_url("**/#inicio")
            expect(imp.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")).to_have_text("2")

            # la carrera llegó de Phoenix (Hoja de Vida): ya no se invita a importar y el perfil la muestra
            expect(imp.locator("[data-career-banner]")).to_have_count(0)
            imp.goto(URL + "/#perfil")
            expect(imp.locator("[data-profile]")).to_contain_text("Ingeniería en ComputaciónDesde Phoenix")
            imp.goto(URL + "/#inicio")

            # marcar en 1 toque desde Inicio (últimas clases), sirve igual en PC, Android y iPhone
            q = imp.locator("[data-quick]").first
            was = q.get_attribute("aria-pressed") == "true"
            antes_1dic = q.get_attribute("data-quick") <= "2026-12-01"  # pasado el semestre, la última clase es la del 2/12
            q.click()
            expect(imp.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")).to_have_text("3" if was else "1")
            if not was:  # recién marcada: «Deshacer» del aviso la quita (exact: el botón de la clase dice "Faltaste · deshacer")
                imp.get_by_role("button", name="Deshacer", exact=True).click()
                expect(imp.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")).to_have_text("2")
                q.click()
                expect(imp.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")).to_have_text("1")

            # progreso del semestre y aviso de "ya puedes faltar a todo" (fecha fija: 1 dic, queda solo el miércoles 2)
            token = imp.evaluate("localStorage.getItem('token')")
            imp.close()
            dic = contexto(b, "2026-12-01")  # contexto aparte: el reloj falso es por contexto
            dp = dic.new_page()
            dp.goto(URL)
            dp.evaluate("t => localStorage.setItem('token', t)", token)
            dp.goto(URL + "/?r=1#inicio")
            bd = dp.locator("[data-course]").filter(has_text="Bases de Datos")
            expect(dp.locator("[data-progress]")).to_contain_text("Llevas 15 de 16 días de clases")
            expect(bd).to_contain_text("Van 15 de 16 clases")
            # como en Phoenix: % de asistencia, justificado (2/09) e inasistencia sobre las 15 clases hechas
            # 2 faltas importadas; la del toque rápido cuenta solo si su clase es de antes del 1/12 (quitó una o agregó otra)
            expect(bd.locator("[data-pct]")).to_have_text("Asistencia 80% · Justificado 7% · Inasistencia 13%" if not antes_1dic else
                                                         "Asistencia 87% · Justificado 7% · Inasistencia 7%" if was else
                                                         "Asistencia 73% · Justificado 7% · Inasistencia 20%")
            expect(bd.get_by_text("Ya puedes faltar a todas las que quedan")).to_be_visible()
            # en «¿Fuiste a clases?» cada clase sin marcar dice cómo queda el ramo si faltó
            expect(dp.locator("[data-quick] [data-if-skip]").first).to_have_text("Si faltaste, te quedan 2 faltas" if was else "Si faltaste, quedas sin margen")
            expect(dp.get_by_text("Ya puedes faltar a todo lo que queda del semestre")).to_be_visible()
            # entre pestañas de la barra la pantalla entra deslizándose desde el lado de la pestaña tocada
            dp.evaluate("location.hash = '#notas'")  # Notas está a la derecha de Inicio
            expect(dp.locator("#view.entering-r")).to_be_attached()
            dp.evaluate("location.hash = '#horario'")  # Horario queda a la izquierda de Notas
            expect(dp.locator("#view.entering-l")).to_be_attached()
            dp.evaluate("location.hash = '#perfil'")  # Perfil no está en la barra: entra como siempre
            expect(dp.locator("#view.entering")).to_be_attached()
            dic.close()
            # 1 de octubre: aún no puede faltar a todo, pero sí si va seguido unas semanas
            octc = contexto(b, "2026-10-01")
            op = octc.new_page()
            op.goto(URL)
            op.evaluate("t => localStorage.setItem('token', t)", token)
            op.goto(URL + "/?r=1#inicio")
            expect(op.locator("[data-course]").filter(has_text="Bases de Datos").get_by_text("Ve a las próximas")).to_be_visible()
            expect(op.locator("[data-ir]")).to_contain_text("después puedes faltar a todo lo que queda del semestre")
            octc.close()

            # notificaciones: aviso en Inicio (se puede cerrar), tarjeta en el perfil y el service worker muestra el push
            page.goto(URL + "/#inicio")
            expect(page.get_by_text("Activa las notificaciones")).to_be_visible()
            page.goto(URL + "/#perfil")
            expect(page.get_by_role("button", name="Activar notificaciones")).to_be_visible()
            page.goto(URL + "/#inicio")
            page.locator("[data-push-dismiss]").click()  # (esta pestaña aún muestra también el aviso de la carrera)
            expect(page.get_by_text("Activa las notificaciones")).to_be_hidden()
            page.reload()
            expect(page.locator("[data-progress]")).to_be_visible()
            expect(page.get_by_text("Activa las notificaciones")).to_be_hidden()
            page.context.grant_permissions(["notifications"])
            reg = page.evaluate("navigator.serviceWorker.ready.then((r) => r.scope)")
            cdp = page.context.new_cdp_session(page)
            regs = []  # escuchar antes de activar: el evento puede llegar durante el enable
            cdp.on("ServiceWorker.workerRegistrationUpdated", lambda e: regs.extend(e["registrations"]))
            cdp.send("ServiceWorker.enable")
            for _ in range(50):  # el evento de registro llega cuando llega: esperar hasta 5 s, no un tiempo fijo
                rid = next((r["registrationId"] for r in regs if r["scopeURL"] == reg), None)
                if rid:
                    break
                page.wait_for_timeout(100)
            cdp.send("ServiceWorker.deliverPushMessage", {"origin": URL, "registrationId": rid,
                                                          "data": '{"title": "Mañana: Certamen 2", "body": "BD", "url": "/#agenda"}'})
            wait_notification(page, "Mañana: Certamen 2")

            # un diálogo abierto no debe quedar encima al cambiar de pantalla (ej: botón atrás)
            page.goto(URL + "/#inicio")
            show_day()
            day.click()
            page.evaluate("location.hash = '#agenda'")
            expect(page.locator("#dlg")).not_to_have_attribute("open", "")

            # recuperación: Phoenix trae el sábado 26/9 y no el miércoles 23/9 → esa clase se hizo el sábado
            r = page.evaluate("""async () => {
              const h = { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("token") };
              const sems = await fetch("/api/semesters", { headers: h }).then((r) => r.json());
              const full = await fetch(`/api/semesters/${sems.find((s) => s.active).id}`, { headers: h }).then((r) => r.json());
              const id = full.courses.find((c) => c.name === "Bases de Datos").id;
              const items = [{ course_id: id, absent: ["2026-09-26"], present: ["2026-09-09", "2026-09-30"] }];
              return fetch("/api/absences/import", { method: "POST", headers: h, body: JSON.stringify({ items }) }).then((r) => r.json());
            }""")
            assert r["makeups"] == [{"course": "Bases de Datos", "original": "2026-09-23", "date": "2026-09-26"}], r
            page.goto(URL + "/#inicio")
            page.reload()
            expect(page.locator("[data-course]").filter(has_text="Bases de Datos")).to_contain_text("Clase del 23/09 recuperada el sábado 26 de septiembre")
            sab = page.locator('[data-date="2026-09-26"]')
            for _ in range(12):
                if sab.count():
                    break
                page.locator("[data-month-next]" if page.locator("[data-date]").first.get_attribute("data-date") < "2026-09" else "[data-month-prev]").click()
            sab.click()
            expect(page.locator("#dlg [data-slot]")).to_have_count(1)
            expect(page.locator("#dlg [data-slot]")).to_be_checked()  # faltó a la recuperación
            # quitarla y anotarla a mano desde el mismo día
            page.locator("#dlg [data-close]").click()
            bd = page.locator("[data-course]").filter(has_text="Bases de Datos")
            bd.locator("summary").click()  # el detalle del ramo
            page.get_by_role("button", name="Quitar recuperación del 26/09").click()
            expect(bd).not_to_contain_text("recuperada")
            sab.click()
            expect(page.locator("#dlg [data-slot]")).to_have_count(0)
            page.get_by_text("¿Hubo clase recuperativa este día?").click()
            expect(page.locator("#dlg select[name=original] option").first).to_have_text("Miércoles 23 de septiembre")  # la más cercana
            page.get_by_role("button", name="Guardar recuperación").click()
            expect(bd).to_contain_text("Clase del 23/09 recuperada el sábado 26 de septiembre")

            # Notas: apartado propio (se calcula al escribir) e importación desde Phoenix con el mismo marcador
            page.goto(URL + "/#notas")
            nbd = page.locator("[data-asignatura]").filter(has_text="Bases de Datos")
            nbd.get_by_role("button", name="Anotar evaluaciones").click()
            dlg = page.locator("#dlg")
            expect(dlg.locator("[data-row]")).to_have_count(3)  # Certamen 1, Certamen 2 y Examen de ejemplo
            dlg.get_by_label("Nota de Certamen 1").fill("5,5")
            dlg.get_by_label("Nota de Certamen 2").fill("3")
            expect(dlg.locator("[data-result]")).to_contain_text("Necesitas 3,7 en Examen")
            dlg.get_by_role("button", name="Guardar", exact=True).click()
            expect(nbd).to_contain_text("Necesitas 3,7 en Examen")
            expect(page.locator("[data-promedio]")).to_have_text("4,3")  # (5,5·30 + 3·30) / 60: lo rendido
            expect(page.get_by_text("Ningún ramo en riesgo")).to_be_visible()
            nbd.get_by_role("button", name="Editar").click()
            dlg.get_by_label("Nota de Certamen 1").fill("2")
            dlg.get_by_label("Nota de Certamen 2").fill("1")
            dlg.get_by_role("button", name="Guardar", exact=True).click()
            expect(page.locator("[data-riesgo]")).to_contain_text("Bases de Datos · No alcanza")
            expect(page.locator("[data-promedio]")).to_have_text("1,5")
            page.goto(URL + "/#importar")
            href = page.locator("[data-bm]").get_attribute("href")
            imp = new_tab(page)
            imp.on("pageerror", lambda e: errors.append(str(e)))
            run_bookmark(imp, href, "phoenix_demo.html", "phoenix_notas_demo.html")
            # las faltas ya estaban emparejadas (se recuerda lo elegido); las notas son nuevas y se revisan
            expect(imp.get_by_label("Bases de Datos I [L-1]").locator("option:checked")).to_have_text("Bases de Datos (Lab)")
            expect(imp.get_by_label("Bases de Datos I", exact=True).locator("option:checked")).to_have_text("Bases de Datos")
            expect(imp.get_by_label("Ciberseguridad Avanzada", exact=True).locator("option:checked")).to_have_text("No importar")
            imp.get_by_role("button", name="Importar").click()
            imp.wait_for_url("**/#inicio")
            # con todo emparejado, el marcador importa solo: sin pantalla de revisión
            run_bookmark(imp, href, "phoenix_demo.html", "phoenix_notas_demo.html")
            imp.wait_for_url("**/#inicio")
            expect(imp.get_by_text("Notas: 1 ramo al día").last).to_be_visible()
            expect(imp.locator("select[data-row]")).to_have_count(0)
            imp.goto(URL + "/#notas")
            nbd = imp.locator("[data-asignatura]").filter(has_text="Bases de Datos")
            expect(nbd).to_contain_text("Teoría 60% · Lab 40%")  # el lab viene en su propia tabla y se junta con la teoría
            expect(nbd).to_contain_text("Necesitas 3,1 en 2° Prueba Parcial, 3° Prueba Parcial y Lab 2")
            expect(nbd).to_contain_text("24/09 1° Prueba Parcial")
            imp.goto(URL + "/#agenda")  # las fechas de Phoenix quedan solas en la agenda (avisos de "Mañana" incluidos)
            expect(imp.get_by_role("heading", name="Agenda")).to_be_visible()
            expect(imp.locator("li", has_text="2° Prueba Parcial")).to_contain_text("Prueba · Bases de Datos · de Phoenix")
            expect(imp.locator("li", has_text="2° Prueba Parcial").get_by_role("button")).to_have_count(0)
            # la agenda en el calendario del celular: enlace .ics privado con las pruebas (también las de Phoenix)
            imp.get_by_role("button", name="En tu celular").click()
            webcal = imp.locator("[data-cal-ios]").get_attribute("href")
            assert webcal.startswith("webcal://127.0.0.1"), webcal
            ics = httpx.get(webcal.replace("webcal:", "http:", 1)).text
            assert "SUMMARY:Prueba · Bases de Datos · 2° Prueba Parcial" in ics.replace("\r\n ", ""), ics[:500]
            imp.locator("#dlg [data-close]").click()
            # Inicio: las pruebas de los próximos 7 días con lo que necesita (20/10: la del 22/10 sí, Lab 2 del 12/11 no)
            sem = contexto(b, "2026-10-20")
            sp = sem.new_page()
            sp.goto(URL)
            sp.evaluate("t => localStorage.setItem('token', t)", imp.evaluate("localStorage.getItem('token')"))
            sp.goto(URL + "/?r=1#inicio")
            expect(sp.locator("[data-pruebas]")).to_contain_text("Jueves 22 de octubre · 2° Prueba Parcial · Bases de Datos")
            expect(sp.locator("[data-pruebas]")).to_contain_text("Necesitas 3,1 en lo que queda")
            expect(sp.locator("[data-pruebas]")).not_to_contain_text("Lab 2")
            sem.close()
            imp.close()

            # servidor dormido (como Render tras 15 min sin uso): la app abre igual con lo guardado y avisa que está despertando
            page.goto(URL + "/#inicio")
            expect(page.locator("[data-progress]")).to_be_visible()
            esperar(page, "navigator.serviceWorker.controller !== null")
            waking = page.get_by_text("Despertando el servidor")
            pausar(srv, True)  # conexiones colgadas, igual que mientras Render despierta
            try:
                page.reload()
                expect(waking).to_be_visible(timeout=8000)
                expect(page.locator("[data-progress]")).to_be_visible(timeout=8000)  # lo último guardado
            finally:
                pausar(srv, False)
            expect(waking).to_be_hidden(timeout=10000)
            expect(page.locator("[data-progress]")).to_be_visible()

            # Render dormido de verdad no cuelga: a los navegadores les responde al tiro su página "waking up".
            # Tampoco debe verse ni quedar guardada (la 2ª recarga abriría la copia)
            render = lambda route: route.fulfill(status=200, content_type="text/html", body="<title>Render</title>SERVICE WAKING UP")
            page.context.route(URL + "/", render)
            try:
                for _ in range(2):
                    page.reload()
                    expect(page.locator("[data-progress]")).to_be_visible(timeout=8000)
                    expect(page.get_by_text("SERVICE WAKING UP")).to_have_count(0)
            finally:
                page.context.unroute(URL + "/", render)
            # datos al instante: con copia guardada la pantalla aparece sin esperar al servidor y se actualiza sola
            hold = """(() => { const f = window.fetch; let go; const gate = new Promise((r) => (go = r)); window.__go = go; window.__calls = [];
              window.fetch = (u, o) => (String(u).startsWith("/api") ? (window.__calls.push(String(u)), gate.then(() => f(u, o))) : f(u, o)); })()"""
            tok = page.evaluate("localStorage.getItem('token')")
            hdr = {"Authorization": "Bearer " + tok}
            ic = contexto(b)
            ip = ic.new_page()
            ip.on("pageerror", lambda e: errors.append(str(e)))
            ip.goto(URL)
            ip.evaluate("t => localStorage.setItem('token', t)", tok)
            ip.goto(URL + "/?r=1#inicio")
            iq = ip.locator("[data-course]").filter(has_text="Bases de Datos").locator("[data-quedan]")
            expect(iq).to_be_visible()
            n = int(iq.inner_text())
            assert httpx.post(URL + "/api/absences", headers=hdr, json={"date": "2026-11-25"}).status_code == 200  # falta marcada desde "otro aparato" (un miércoles que el toque rápido nunca marca)
            ip.add_init_script(hold)  # desde ahora, al cargar la página el servidor no responde hasta llamar a __go()
            ip.reload()
            expect(iq).to_have_text(str(n), timeout=1000)  # lo guardado, al tiro: no espera al servidor
            ip.evaluate("window.__go()")
            expect(iq).to_have_text(str(n - 1))  # llegó la respuesta con la falta nueva: la pantalla se actualiza sola
            # …y se redibuja con lo recién traído, sin pedirlo otra vez (si no, un dato que cambia siempre la haría recargar sin fin)
            assert ip.evaluate("window.__calls.filter((u) => u.includes('/summary')).length") == 1, ip.evaluate("window.__calls")
            # …salvo que ya haya escrito algo: una respuesta distinta no le borra el texto (lo nuevo se ve al volver a la pantalla)
            ip.evaluate("location.hash = '#perfil'")
            expect(ip.locator("[data-card]")).to_contain_text("Probando Falven")
            assert httpx.patch(URL + "/api/me", headers=hdr, json={"status": "Desde otro aparato"}).status_code == 200
            ip.reload()
            ip.get_by_label("Estado").fill("escribiendo")
            ip.evaluate("window.__go()")
            esperar(ip, "localStorage.getItem('api:/me').includes('Desde otro aparato')")  # la respuesta ya llegó
            ip.wait_for_timeout(500)
            expect(ip.get_by_label("Estado")).to_have_value("escribiendo")
            ip.evaluate("location.hash = '#inicio'")
            ip.evaluate("location.hash = '#perfil'")
            expect(ip.locator("[data-card]")).to_contain_text("Desde otro aparato")
            assert httpx.patch(URL + "/api/me", headers=hdr, json={"status": "Probando Falven"}).status_code == 200  # se deja como estaba
            assert httpx.request("DELETE", URL + "/api/absences", headers=hdr, json={"date": "2026-11-25"}).status_code == 204
            ic.close()

            # olvidó la contraseña: con usuario + código pone una nueva y recibe otro código
            rc = contexto(b)
            rp = rc.new_page()
            rp.goto(URL)
            rp.get_by_role("button", name="¿Olvidaste tu contraseña?").click()
            # sin código ni correo verificado nadie puede comprobar de quién es la cuenta: se dice tal cual
            expect(rp.get_by_text("no hay forma de comprobar que la cuenta es tuya")).to_be_visible()
            expect(rp.get_by_text("quien administra Falven")).to_have_count(0)
            rp.get_by_label("Usuario", exact=True).fill("cristian")
            rp.get_by_label("Código de recuperación").fill(code.lower())
            rp.get_by_label("Contraseña nueva").fill("nueva123")
            rp.get_by_role("button", name="Cambiar contraseña y entrar").click()
            expect(rp.locator("[data-recovery-code]")).not_to_have_text(code)
            rp.get_by_role("button", name="Ya lo guardé").click()
            rp.wait_for_url("**/#inicio")
            rc.close()
            # al cambiar la contraseña se cierran las otras sesiones: esta pestaña seguía abierta con la anterior
            page.reload()
            expect(page.get_by_text("Tu sesión se cerró")).to_be_visible()
            page.get_by_label("Usuario").fill("cristian")
            page.get_by_label("Contraseña").fill("nueva123")
            page.locator("form").get_by_role("button", name="Entrar").click()
            page.wait_for_url("**/#inicio")
            expect(page.locator("[data-progress]")).to_be_visible()

            # cuenta de antes (sin código de recuperación): al abrir Falven tiene que crearlo; el cuadro no se puede saltar
            tok = httpx.post(URL + "/api/auth/register", json={"username": "antigua", "display_name": "Antigua", "password": "secreto1"}).json()["token"]
            con = sqlite3.connect(db)
            con.execute("UPDATE users SET recovery_hash = NULL WHERE username = 'antigua'")
            con.commit()
            con.close()
            ac = contexto(b)
            ap = ac.new_page()
            ap.goto(URL)
            ap.evaluate("t => localStorage.setItem('token', t)", tok)
            ap.goto(URL + "/?r=1#perfil")
            must = ap.get_by_role("heading", name="Crea tu código de recuperación")
            expect(must).to_be_visible()
            ap.keyboard.press("Escape")
            ap.keyboard.press("Escape")
            ap.evaluate("location.hash = '#amigos'")
            expect(ap.get_by_role("heading", name="Amigos", exact=True)).to_be_attached()
            expect(must).to_be_visible()
            ap.get_by_role("button", name="Crear mi código").click()
            expect(ap.locator("[data-recovery-code]")).to_have_text(re.compile(r"^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$"))
            ap.keyboard.press("Escape")
            ap.keyboard.press("Escape")
            expect(ap.locator("[data-recovery-code]")).to_be_visible()  # se muestra una sola vez: no se cierra por accidente
            ap.get_by_role("button", name="Ya lo guardé").click()
            expect(ap.locator("#dlg")).not_to_have_attribute("open", "")
            ap.reload()
            expect(ap.get_by_role("heading", name="Amigos", exact=True)).to_be_visible()
            expect(must).to_have_count(0)  # ya lo tiene: no se le vuelve a pedir
            ac.close()

            # borrar una propuesta: solo quien la creó, y pide confirmar con un segundo toque
            hc = {"Authorization": "Bearer " + page.evaluate("localStorage.getItem('token')")}
            amiga = httpx.post(URL + "/api/auth/register", json={"username": "amiga", "display_name": "Amiga", "password": "secreto1"}).json()["token"]
            assert httpx.post(URL + "/api/friends", headers=hc, json={"username": "amiga"}).status_code == 200
            yo = httpx.get(URL + "/api/me", headers=hc).json()["id"]
            assert httpx.post(f"{URL}/api/friends/{yo}/accept", headers={"Authorization": "Bearer " + amiga}).status_code == 200
            assert httpx.post(URL + "/api/proposals", headers=hc, json={"date": "2027-03-03", "note": "cine", "user_ids": [httpx.get(URL + "/api/me", headers={"Authorization": "Bearer " + amiga}).json()["id"]]}).status_code == 200
            page.goto(URL + "/?r=1#propuestas")  # carga completa: la propuesta se creó por fuera, la lista guardada no la tiene
            borrar = page.get_by_role("button", name="Borrar propuesta")
            borrar.click()
            expect(page.get_by_role("button", name=re.compile("^¿Seguro?"))).to_contain_text("se quitan las faltas que marcó")
            expect(page.get_by_text("“cine”")).to_be_visible()  # el primer toque no borra
            page.get_by_role("button", name=re.compile("^¿Seguro?")).click()
            expect(page.get_by_text("Propuesta borrada")).to_be_visible()
            expect(page.get_by_text("No hay propuestas todavía.")).to_be_visible()
            assert httpx.get(URL + "/api/proposals", headers={"Authorization": "Bearer " + amiga}).json() == []  # se borró para todos

            # próximo semestre: el marcador también sigue la oferta académica de Phoenix y queda para toda la carrera
            ha = {"Authorization": "Bearer " + amiga}
            antes = httpx.get(URL + "/api/semesters", headers=hc).json()
            run_bookmark(page, href, "phoenix_demo.html", "phoenix_notas_demo.html", oferta=True)
            page.wait_for_url("**/#inicio")
            of = httpx.get(URL + "/api/offers/current", headers=hc).json()["offer"]
            assert of["term"] == "1-2027" and [c["code"] for c in of["courses"]] == ["07071", "07073", "991910092"]  # Bases de Datos I no se oferta
            soft = of["courses"][0]
            assert (soft["level"], soft["sections"][0]) == ("7º", {"sec": "T-1", "blocks": ["Lu 16:15-17:45", "Ma 16:15-17:45"], "room": "Sala N° 3 DII", "teacher": "Jose Patricio Villanueva Videla", "seats": 40})
            bd = {x["sec"]: x for x in of["courses"][1]["sections"]}
            assert (bd["T-1"]["blocks"], bd["L-1"]["room"], bd["L-2"]["room"], bd["L-2"]["teacher"]) == (["Ma 11:30-13:00", "Ju 11:30-13:00"], "", "Laboratorio 2 - ACI", "")
            assert of["courses"][2]["level"] == "EFG"
            # la amiga (misma carrera) ya eligió: Software I y Base de Datos II con el L-2
            assert httpx.put(URL + "/api/me/career", headers=ha, json={"career": "Ingeniería en Computación"}).status_code == 200
            assert httpx.put(f"{URL}/api/offers/{of['id']}/plan", headers=ha, json={"courses": ["07071", "07073"], "sections": ["07071:T-1", "07071:L-1", "07073:T-1", "07073:L-2"]}).status_code == 200
            page.goto(URL + "/#horario")
            page.get_by_role("link", name=re.compile("Arma tu próximo semestre")).click()
            expect(page.get_by_role("heading", name="Próximo semestre")).to_be_visible()
            page.get_by_label("Ingeniería de Software I").check()
            page.get_by_label("Base de Datos II").check()
            expect(page.locator("[data-cuantos]")).to_have_text("2 horarios posibles")  # solo cambia el laboratorio de Base de Datos II
            expect(page.get_by_label("Ordenar por")).to_have_value("amigos")
            expect(page.locator('[data-bloque="07073:L-2"]')).to_contain_text("A")  # primero la opción donde coincide con la amiga
            expect(page.locator('[data-bloque="07073:L-1"]')).to_have_count(0)
            page.get_by_text("Electivos de formación general").click()
            page.get_by_label("Fútbol Damas y Varones").check()  # Ma/Ju 16:15: choca con la teoría de Software I
            expect(page.get_by_role("heading", name="Ningún horario calza")).to_be_visible()
            expect(page.locator("[data-resultado]")).to_contain_text("Ingeniería de Software I (Teoría) con Fútbol Damas y Varones (Laboratorio)")
            expect(page.locator("[data-resultado]")).to_contain_text("márcale «Puede chocar» a uno")
            page.locator('[data-choca="991910092"]').check()  # lo toma igual: Fútbol puede chocar
            expect(page.locator("[data-cuantos]")).to_have_text("2 horarios posibles")
            expect(page.locator("[data-topes]")).to_have_text("1 tope")  # el martes 16:15 (el jueves no tiene Software)
            assert page.locator("[data-tope]").count() == 2
            r1, r2 = (page.locator(f'[data-bloque="{x}"][data-tope]').bounding_box() for x in ("07071:T-1", "991910092:L-1"))
            assert r1["x"] + r1["width"] <= r2["x"] + 1 or r2["x"] + r2["width"] <= r1["x"] + 1, (r1, r2)  # lado a lado, no uno encima del otro
            page.get_by_label("Fútbol Damas y Varones").uncheck()
            expect(page.locator('[data-choca="991910092"]')).to_be_hidden()
            expect(page.locator("[data-topes]")).to_have_count(0)
            page.get_by_role("button", name="Siguiente").click()
            expect(page.locator('[data-bloque="07073:L-1"]')).to_be_visible()
            page.get_by_role("button", name="Elegir esta opción").click()
            expect(page.get_by_role("button", name="Es tu elección")).to_be_visible()
            plan = httpx.get(URL + "/api/offers/current", headers=ha).json()["friends"]
            assert [(f["username"], sorted(f["sections"])) for f in plan] == [("cristian", ["07071:L-1", "07071:T-1", "07073:L-1", "07073:T-1"])]  # la amiga la ve
            page.reload()  # lo marcado y la opción quedan
            expect(page.get_by_role("button", name="Es tu elección")).to_be_visible()
            page.get_by_role("button", name="Crear semestre con este horario").click()
            expect(page.get_by_label("Primer día de clases")).to_have_value("2027-03-15")  # del calendario académico 2027
            expect(page.get_by_label("Último día de clases")).to_have_value("2027-07-02")
            page.locator("#dlg").get_by_role("button", name="Crear semestre").click()
            page.wait_for_url("**/#horario")
            nuevo = next(x for x in httpx.get(URL + "/api/semesters", headers=hc).json() if x["active"])
            assert (nuevo["name"], nuevo["start_date"], nuevo["end_date"]) == ("ULS 2027-1", "2027-03-15", "2027-07-02"), nuevo
            cursos = httpx.get(f"{URL}/api/semesters/{nuevo['id']}", headers=hc).json()["courses"]
            assert sorted((c["name"], c["kind"], c["min_pct"], len(c["slots"])) for c in cursos) == [
                ("Base de Datos II", "L", 70, 1), ("Base de Datos II", "T", 60, 2), ("Ingeniería de Software I", "L", 70, 1), ("Ingeniería de Software I", "T", 60, 2)]
            viejo = next(x for x in antes if x["active"])
            assert httpx.patch(f"{URL}/api/semesters/{viejo['id']}", headers=hc, json={"active": True}).status_code == 200  # el resto de la prueba sigue con el de antes

            # correo de recuperación: se agrega en el perfil y queda guardado recién al abrir el enlace que llega
            page.goto(URL + "/#perfil")
            page.get_by_label("Correo", exact=True).fill("Cris@correo.cl")
            page.get_by_role("button", name="Verificar").click()
            expect(page.get_by_text("Te enviamos un enlace")).to_be_visible()
            vc = contexto(b)  # el correo se abre en otro navegador, sin sesión
            vp = vc.new_page()
            vp.goto(mail_link(mails, "cris@correo.cl", "verificar"))
            expect(vp.get_by_role("heading", name="Correo confirmado")).to_be_visible()
            page.reload()
            expect(page.locator("[data-email-card]")).to_contain_text("cris@correo.cl")
            # olvidó la contraseña y no tiene el código: pide el enlace con su correo y pone otra
            vp.get_by_role("link", name="Entrar a Falven").click()
            vp.get_by_role("button", name="¿Olvidaste tu contraseña?").click()
            vp.get_by_label("Usuario o correo").fill("cris@correo.cl")
            vp.get_by_role("button", name="Enviarme el enlace").click()
            expect(vp.get_by_text("ya te enviamos el enlace")).to_be_visible()
            vp.goto(mail_link(mails, "cris@correo.cl", "restablecer"))
            vp.get_by_label("Contraseña nueva").fill("porcorreo1")
            vp.get_by_role("button", name="Guardar y entrar").click()
            vp.wait_for_url("**/#inicio")
            expect(vp.locator("[data-progress]")).to_be_visible()
            assert httpx.post(URL + "/api/auth/login", json={"username": "cristian", "password": "porcorreo1"}).status_code == 200
            vc.close()
            # ese cambio también cierra la sesión de la otra pestaña, y al correo verificado le llega el aviso
            page.reload()
            expect(page.get_by_text("Tu sesión se cerró")).to_be_visible()
            for _ in range(50):  # el aviso sale en segundo plano
                if any(m["to"] == ["cris@correo.cl"] and m["subject"].startswith("Cambió la contraseña") for m in mails):
                    break
                time.sleep(0.1)
            else:
                raise AssertionError(f"no llegó el aviso del cambio de contraseña: {[m['subject'] for m in mails]}")
            assert not errors, errors
            sw_takeover(b)
            b.close()
        print("E2E PASS")
    finally:
        srv.terminate()
        resend.shutdown()


if __name__ == "__main__":
    casos = subprocess.Popen([sys.executable, str(ROOT / "tests" / "e2e_casos.py")])  # en paralelo
    main()
    sys.exit(casos.wait())
