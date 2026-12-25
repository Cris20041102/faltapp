"""E2E de lo que no pasa todos los días: fin de semestre, importar entre semestres, sin internet, la cuenta e invitar.
Lo corre tests/e2e.py en paralelo; solo: python tests/e2e_casos.py  (no lo corre pytest)."""
import json
import sys
import traceback
import urllib.parse

import httpx
from playwright.sync_api import expect, sync_playwright

from e2e import contexto, esperar, servidor

PORT = 8768
URL = f"http://127.0.0.1:{PORT}"
errores = []  # de JavaScript o de la política de seguridad de index.html, en cualquier pantalla


def cuenta(usuario):
    r = httpx.post(URL + "/api/auth/register", json={"username": usuario, "display_name": usuario.title(), "password": "secreto1"})
    return {"Authorization": "Bearer " + r.json()["token"]}


def semestre(h, nombre="ULS 2026-2", inicio="2026-08-10", fin="2026-12-04", **ramos):
    """Crea el semestre (queda activo) con ramos nombre=(tipo, % mínimo, día de la semana)."""
    s = httpx.post(URL + "/api/semesters", headers=h, json={"name": nombre, "start_date": inicio, "end_date": fin, "country_code": "CL"}).json()
    for n, (kind, pct, dia) in ramos.items():
        r = httpx.post(f"{URL}/api/semesters/{s['id']}/courses", headers=h, json={
            "name": n.replace("_", " "), "kind": kind, "min_pct": pct, "slots": [{"weekday": dia, "start_time": "09:45", "end_time": "11:15"}]})
        assert r.status_code == 200, r.text
    return s["id"]


def ramos(h, sid):
    return httpx.get(f"{URL}/api/semesters/{sid}", headers=h).json()["courses"]


def abrir(b, h, pantalla="inicio", **kw):
    p = contexto(b, **kw).new_page()
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: errores.append(str(e)) if e.name != "Error" else None)  # "Error": lo que responde la API, ya mostrado como aviso
    p.on("console", lambda m: errores.append(m.text) if "Content Security Policy" in m.text else None)
    p.goto(URL)
    p.evaluate("t => localStorage.setItem('token', t)", h["Authorization"].removeprefix("Bearer "))
    p.goto(f"{URL}/?r=1#{pantalla}")
    return p


ir = lambda p, pantalla: p.evaluate("h => { location.hash = h }", "#" + pantalla)
llega = lambda p, pantalla: p.wait_for_url(lambda u: u.endswith("#" + pantalla))


def cierre(b):
    """Terminadas las clases, Inicio muestra cómo quedó cada ramo y el paso al próximo semestre."""
    h = cuenta("ana")
    semestre(h, Cálculo=("T", 60, 2), Física=("L", 70, 0))  # 17 clases cada uno; Física permite 5 faltas
    for d in ("2026-08-10", "2026-08-17", "2026-08-24", "2026-08-31", "2026-09-07", "2026-09-21", "2026-08-12", "2026-08-19"):
        assert httpx.post(URL + "/api/absences", headers=h, json={"date": d}).status_code == 200
    p = abrir(b, h, fecha="2026-12-04")  # el último día de clases todavía se ve normal
    expect(p.get_by_role("heading", name="Faltas disponibles")).to_be_visible()
    p = abrir(b, h, fecha="2026-12-24")
    expect(p.get_by_role("heading", name="Asistencia final")).to_be_visible()
    expect(p.locator("[data-cierre]")).to_contain_text("Terminó el 4 de diciembre")
    expect(p.locator("[data-cierre]")).to_contain_text("1 de 2 cumplidos")
    expect(p.locator("[data-cierre]")).to_contain_text("Según las faltas que marcaste o importaste")  # no es el registro oficial
    calculo, fisica = (p.locator("[data-course]").filter(has_text=n) for n in ("Cálculo", "Física"))
    expect(calculo.locator("[data-quedan]")).to_have_text("88%")
    expect(calculo).to_contain_text("Cumpliste la asistencia")
    expect(fisica.locator("[data-quedan]")).to_have_text("64%")  # 64,7: no se redondea a favor
    expect(fisica).to_contain_text("Reprobado por asistencia")
    for texto in ("Faltas disponibles", "Días completos que aún puedes faltar", "¿Fuiste a clases?", "días de clases"):
        expect(p.get_by_text(texto)).to_have_count(0)
    expect(p.get_by_role("link", name="Arma tu próximo semestre")).to_be_visible()
    expect(p.get_by_text("No puedes faltar")).to_have_count(0)  # tampoco en la leyenda del calendario

    p.get_by_role("link", name="Crea tu próximo semestre").click()  # con las fechas de la U ya puestas
    nombre = p.get_by_label("Nombre del semestre")
    expect(nombre).to_be_visible()
    expect(nombre).to_have_value("ULS 2027-1")
    expect(p.get_by_label("Inicio")).to_have_value("2027-03-15")
    p.get_by_label("Calendario").select_option("")  # «Otro»: en blanco, para escribirlas
    expect(nombre).to_have_value("")
    expect(p.get_by_label("Inicio")).to_have_value("")
    p.get_by_label("Calendario").select_option(label="Universidad de La Serena · 1er semestre 2027")
    p.get_by_role("button", name="Crear semestre").click()
    llega(p, "horario")
    nuevo = next(s["id"] for s in httpx.get(URL + "/api/semesters", headers=h).json() if s["active"])
    httpx.post(f"{URL}/api/semesters/{nuevo}/courses", headers=h, json={
        "name": "Cálculo II", "kind": "T", "min_pct": 60, "slots": [{"weekday": 0, "start_time": "09:45", "end_time": "11:15"}]})
    p.goto(URL + "/?r=2#inicio")
    expect(p.locator("[data-progress]")).to_contain_text("Las clases parten el lunes 15 de marzo")


def importar(b):
    """Phoenix sigue mostrando el semestre anterior un tiempo: lo que trae va al semestre de esas fechas."""
    h = cuenta("beto")
    viejo = semestre(h, Base_de_Datos_I=("T", 60, 3))
    nuevo = semestre(h, "ULS 2027-1", "2027-03-15", "2027-07-02", Base_de_Datos_II=("T", 60, 1))

    def phoenix(año, mes, examen):  # la nota del examen es de después de la última clase
        d = {"asistencia": [{"name": "Base de Datos I", "section": "[T-1]", "absent": [f"{año}-{mes}-08"], "present": [f"{año}-{mes}-01"], "justified": []}],
             "notas": [{"name": "Base de Datos I", "section": "[T-1]", "shares": {}, "evals": [{"date": examen, "name": "Examen", "weight": 100, "grade": 5.5}]}]}
        return "importar/" + urllib.parse.quote(json.dumps(d))
    p = abrir(b, h, phoenix(2026, 10, "2026-12-10"), fecha="2027-01-10")
    expect(p.get_by_label("Base de Datos I [T-1]").locator("option:checked")).to_have_text("Base de Datos I (Teoría)")
    p.get_by_role("button", name="Importar").click()
    llega(p, "inicio")
    expect(p.get_by_text("Phoenix aún muestra ULS 2026-2")).to_be_visible()  # se avisa: en Inicio está el otro semestre
    assert ramos(h, viejo)[0]["grades"]["items"][0]["grade"] == 5.5
    assert ramos(h, nuevo)[0]["grades"] is None

    p = abrir(b, h, phoenix(2025, 10, "2025-12-10"), fecha="2027-01-10")  # uno de antes de usar Falven
    llega(p, "inicio")
    expect(p.get_by_text("Phoenix todavía muestra un semestre anterior")).to_be_visible()
    p = abrir(b, h, phoenix(2027, 10, "2027-10-20"), fecha="2027-10-21")  # ya partió otro y no lo ha creado
    llega(p, "semestre")
    expect(p.get_by_text("Phoenix ya muestra otro semestre")).to_be_visible()
    expect(p.get_by_label("Nombre del semestre")).to_have_value("ULS 2027-2")
    assert ramos(h, nuevo)[0]["grades"] is None


def sin_internet(b):
    """Nada falla en silencio, lo guardado se sigue viendo y al volver la señal se actualiza solo."""
    h = cuenta("carla")
    semestre(h, Cálculo=("T", 60, 1))
    p = abrir(b, h)  # martes: hoy tuvo clase
    falte = p.locator("[data-quick]").first
    expect(falte).to_be_visible()
    p.context.set_offline(True)
    falte.click()
    expect(p.get_by_text("Sin conexión: no se guardó")).to_be_visible()
    expect(falte).to_have_attribute("aria-pressed", "false")
    ir(p, "agenda")  # nunca la abrió: no hay copia guardada
    error = p.get_by_role("heading", name="No pudimos cargar esta pantalla")
    expect(error).to_be_visible()
    p.get_by_role("button", name="Reintentar").click()
    expect(p.get_by_text("Sin conexión: revisa tu internet")).to_have_count(1)  # el mismo aviso no se repite
    expect(error).to_be_visible()
    ir(p, "inicio")
    expect(falte).to_be_visible()  # esta sí
    ir(p, "agenda")
    expect(error).to_be_visible()
    p.context.set_offline(False)
    expect(p.get_by_role("heading", name="Agenda")).to_be_visible()

    ir(p, "perfil")
    p.get_by_label("Estado").fill("escribiendo")  # lo que está escribiendo no se le borra
    p.context.set_offline(True)
    p.context.set_offline(False)
    p.wait_for_timeout(500)
    expect(p.get_by_label("Estado")).to_have_value("escribiendo")


def celular(b):
    """«¿Fuiste a clases?» es lo de todos los días: en el celular va justo después de los ramos, y el aviso diario abre ahí."""
    h = cuenta("dani")
    semestre(h, Cálculo=("T", 60, 1))
    y = lambda p, sel: p.locator(sel).first.bounding_box()["y"]
    p = abrir(b, h)
    expect(p.locator("#fuiste")).to_be_visible()
    assert y(p, "[data-course]") < y(p, "#fuiste") < y(p, "#cal")
    pc = abrir(b, h, ancho=1440)
    expect(pc.locator("#fuiste")).to_be_visible()
    assert y(pc, "#cal") < y(pc, "#fuiste") and pc.locator("#cal").bounding_box()["x"] > 700  # en PC, columna derecha
    p = abrir(b, h, "inicio/fuiste")
    esperar(p, "scrollY > 0 && Math.abs(document.querySelector('#fuiste').getBoundingClientRect().top) < 40")
    assert p.url.endswith("#inicio")  # salta una sola vez: al refrescar la pantalla no


def mi_cuenta(b):
    h = cuenta("eli")
    semestre(h, Cálculo=("T", 60, 1))
    p = abrir(b, h)
    aviso = p.locator("[data-mail-banner]")
    aviso.get_by_role("link", name="Agregar correo").click()
    esperar(p, "document.querySelector('#correo')?.getBoundingClientRect().top < innerHeight")
    ir(p, "inicio")
    aviso.get_by_role("button", name="Cerrar aviso").click()
    expect(aviso).to_have_count(0)
    p.reload()
    expect(p.locator("[data-course]")).to_be_visible()
    expect(aviso).to_have_count(0)

    ir(p, "perfil")
    p.get_by_text("Cambiar contraseña").click()
    p.get_by_label("Contraseña nueva").fill("nueva123")
    p.get_by_label("Contraseña actual").fill("otra-cosa")
    p.get_by_role("button", name="Guardar contraseña").click()
    expect(p.get_by_text("Esa no es tu contraseña actual")).to_be_visible()
    p.get_by_label("Contraseña actual").fill("secreto1")
    p.get_by_role("button", name="Guardar contraseña").click()
    expect(p.get_by_text("Contraseña cambiada")).to_be_visible()
    p.reload()
    expect(p.get_by_role("heading", name="Tu perfil")).to_be_visible()  # sigue dentro…
    assert httpx.get(URL + "/api/me", headers=h).status_code == 401  # …y las demás sesiones se cerraron

    p.get_by_role("button", name="Eliminar mi cuenta").click()
    dlg = p.locator("#dlg")
    dlg.get_by_label("Tu contraseña").fill("otra-cosa")
    dlg.get_by_role("button", name="Eliminar para siempre").click()
    expect(p.get_by_text("Esa no es tu contraseña actual")).to_be_visible()
    assert p.evaluate("document.querySelector('#toast').matches(':popover-open')")  # se lee sobre el cuadro abierto, no borroso detrás
    dlg.get_by_label("Tu contraseña").fill("nueva123")
    dlg.get_by_role("button", name="Eliminar para siempre").click()
    llega(p, "login")
    expect(p.get_by_text("Eliminamos tu cuenta")).to_be_visible()
    assert httpx.post(URL + "/api/auth/login", json={"username": "eli", "password": "nueva123"}).status_code == 401


def invitar(b):
    p = abrir(b, cuenta("fran"), "amigos")
    p.evaluate("window.enviado = []; navigator.share = async (d) => { window.enviado.push(d); }; 0")  # el menú de compartir del celular
    boton = p.get_by_role("button", name="Invitar")
    boton.click()
    d = p.evaluate("window.enviado[0]")
    assert "@fran" in d["text"] and d["url"] == URL, d
    p.evaluate("navigator.share = undefined")  # sin ese menú se copia
    p.context.grant_permissions(["clipboard-read", "clipboard-write"])
    boton.click()
    expect(p.get_by_text("Invitación copiada")).to_be_visible()
    copiado = p.evaluate("navigator.clipboard.readText()")
    assert "@fran" in copiado and URL in copiado, copiado


def main():
    solo = sys.argv[1:]
    fallas = []
    srv, _ = servidor(PORT, RESEND_URL="http://127.0.0.1:9")  # con correo disponible, pero estas pruebas no mandan ninguno
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(channel="chromium")
            for caso in (cierre, importar, sin_internet, celular, mi_cuenta, invitar):
                if solo and caso.__name__ not in solo:
                    continue
                try:
                    caso(b)
                except Exception as e:
                    fallas.append(caso.__name__)
                    en = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == __file__][-1]
                    print(f"--- {caso.__name__}, línea {en.lineno}: {en.line}\n    " + " / ".join(str(e).splitlines()[:4]))
            b.close()
    finally:
        srv.terminate()
    if errores:
        print("Errores en el navegador:", *errores, sep="\n")
    print(f"E2E CASOS FAIL: {', '.join(fallas) or 'errores en el navegador'}" if fallas or errores else "E2E CASOS PASS")
    sys.exit(bool(fallas or errores))


if __name__ == "__main__":
    main()
