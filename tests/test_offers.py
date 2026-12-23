"""Oferta académica del próximo semestre (desde Phoenix) y la elección de secciones de cada uno."""
import copy

from tests.conftest import register
from tests.test_social import COMPU, carrera, friends, me

OFERTA = {"portal": "phoenix.cic.userena.cl", "term": "1-2027", "courses": [
    {"level": "7º", "code": "07071", "name": "Ingeniería de Software I", "sections": [
        {"sec": "T-1", "blocks": ["Lu 16:15-17:45", "Ma 16:15-17:45"], "room": "Sala N° 3 DII", "teacher": "Jose Villanueva", "seats": 40},
        {"sec": "L-1", "blocks": ["Vi 16:15-17:45"], "room": "", "teacher": "", "seats": 30}]},
    {"level": "7º", "code": "07073", "name": "Base de Datos II", "sections": [
        {"sec": "T-1", "blocks": ["Ma 11:30-13:00", "Ju 11:30-13:00"], "room": "Sala N° 3 DII", "teacher": "Bastian Rojas", "seats": 40},
        {"sec": "L-1", "blocks": ["Vi 09:45-11:15"], "room": "", "teacher": "Bastian Rojas", "seats": 20},
        {"sec": "L-2", "blocks": ["Vi 08:00-09:30"], "room": "", "teacher": "Luis Molina", "seats": 20}]},
]}
PLAN = {"courses": ["07071", "07073"], "sections": ["07071:T-1", "07071:L-1", "07073:T-1", "07073:L-2"]}


def con_carrera(client, username="cristian", c=COMPU):
    h = register(client, username)
    assert carrera(client, h, c).status_code == 200
    return h


def actual(client, h):
    r = client.get("/api/offers/current", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def test_subir_la_oferta_y_verla(client):
    h = con_carrera(client)
    r = client.put("/api/offers", headers=h, json=OFERTA)
    assert r.status_code == 200, r.text
    got = actual(client, h)
    assert (got["offer"]["term"], got["offer"]["career"]) == ("1-2027", COMPU)
    assert [c["code"] for c in got["offer"]["courses"]] == ["07071", "07073"]
    assert got["offer"]["courses"][1]["sections"][2] == OFERTA["courses"][1]["sections"][2]
    assert (got["plan"], got["friends"]) == (None, [])


def test_una_oferta_por_carrera_y_semestre_la_actualiza_cualquiera(client):
    ha, hb = con_carrera(client, "ana"), con_carrera(client, "beto")
    first = client.put("/api/offers", headers=ha, json=OFERTA).json()["id"]
    nueva = copy.deepcopy(OFERTA)
    nueva["courses"][1]["sections"].pop()  # Phoenix quitó el L-2
    assert client.put("/api/offers", headers=hb, json=nueva).json()["id"] == first
    assert [s["sec"] for s in actual(client, ha)["offer"]["courses"][1]["sections"]] == ["T-1", "L-1"]
    otra = con_carrera(client, "carla", "Ingeniería Civil Industrial")
    assert actual(client, otra) == {"offer": None, "plan": None, "friends": []}


def test_la_mas_nueva_es_la_del_semestre_que_viene(client):
    h = con_carrera(client)
    client.put("/api/offers", headers=h, json=OFERTA)
    client.put("/api/offers", headers=h, json=OFERTA | {"term": "2-2026"})  # una vieja que alguien importó después
    assert actual(client, h)["offer"]["term"] == "1-2027"


def test_sin_carrera_no_se_sabe_de_quien_es_la_oferta(client):
    r = client.put("/api/offers", headers=register(client), json=OFERTA)
    assert r.status_code == 403 and r.json()["detail"] == "Primero importa desde Phoenix: así sabemos de qué carrera es la oferta"


def test_oferta_mal_formada(client):
    h = con_carrera(client)
    for malo in ("Xx 10:00-11:30", "Lu 10:00", "Lu 10:00-11:30; DROP"):
        o = copy.deepcopy(OFERTA)
        o["courses"][0]["sections"][0]["blocks"] = [malo]
        assert client.put("/api/offers", headers=h, json=o).status_code == 422, malo
    o = copy.deepcopy(OFERTA)
    o["courses"][0]["sections"][0]["sec"] = "Z-1"
    assert client.put("/api/offers", headers=h, json=o).status_code == 422
    assert client.put("/api/offers", headers=h, json=OFERTA | {"term": "2027"}).status_code == 422
    assert client.put("/api/offers", headers=h, json=OFERTA | {"courses": OFERTA["courses"] * 151}).status_code == 422


def test_elegir_secciones(client):
    h = con_carrera(client)
    oid = client.put("/api/offers", headers=h, json=OFERTA).json()["id"]
    r = client.put(f"/api/offers/{oid}/plan", headers=h, json=PLAN)
    assert r.status_code == 200, r.text
    assert actual(client, h)["plan"] == PLAN
    for malo in ({"courses": ["07071"], "sections": ["07071:L-9"]}, {"courses": ["99999"], "sections": []},
                 {"courses": ["07071"], "sections": ["07073:T-1"]}):  # sección de un ramo que no marcó
        r = client.put(f"/api/offers/{oid}/plan", headers=h, json=malo)
        assert r.status_code == 400 and r.json()["detail"] == "Esa sección no está en la oferta", malo
    assert actual(client, h)["plan"] == PLAN  # lo malo no pisó lo guardado


def test_oferta_de_otra_carrera_no_se_puede_elegir(client):
    oid = client.put("/api/offers", headers=con_carrera(client, "ana"), json=OFERTA).json()["id"]
    otra = con_carrera(client, "carla", "Ingeniería Civil Industrial")
    assert client.put(f"/api/offers/{oid}/plan", headers=otra, json=PLAN).status_code == 404
    assert client.put("/api/offers/999/plan", headers=otra, json=PLAN).status_code == 404


def test_tus_amigos_ven_tu_eleccion(client):
    ha, hb, ida, idb = friends(client)
    for h in (ha, hb):
        carrera(client, h)
    oid = client.put("/api/offers", headers=ha, json=OFERTA).json()["id"]
    client.put(f"/api/offers/{oid}/plan", headers=ha, json=PLAN)
    got = actual(client, hb)["friends"]
    assert [(f["username"], f["sections"]) for f in got] == [("ana", PLAN["sections"])]
    carla = con_carrera(client, "carla")  # misma carrera pero no es amiga
    assert actual(client, carla)["friends"] == []
    client.post("/api/friends", headers=carla, json={"username": "ana"})  # solicitud sin aceptar
    assert actual(client, carla)["friends"] == []
    assert me(client, ha)["id"] == ida
