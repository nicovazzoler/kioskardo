import uuid
from datetime import timedelta

import pytest

from app.modelos import Kiosko, Miembro, Rol, Usuario
from tests.test_locales import cliente_de
from tests.test_productos import nuevo_producto


def guardar(cliente, productos, promo_id=None, **cambios):
    datos = {
        "nombre": "2x1 en alfajores",
        "tipo": "lleva_paga",
        "lleva": 2,
        "paga": 1,
        "productos": [{"producto_id": p["id"]} for p in productos],
    }
    datos.update(cambios)
    return cliente.put(f"/api/promos/{promo_id or uuid.uuid4()}", json=datos)


def test_crear_y_listar(cliente):
    alfajor = nuevo_producto(cliente)
    respuesta = guardar(cliente, [alfajor], hasta="2026-12-31")
    assert respuesta.status_code == 200, respuesta.text

    [promo] = cliente.get("/api/promos").json()
    assert promo["nombre"] == "2x1 en alfajores"
    assert (promo["lleva"], promo["paga"], promo["hasta"]) == (2, 1, "2026-12-31")
    assert promo["productos"] == [{"producto_id": alfajor["id"], "cantidad": 1}]
    assert promo["todos_los_locales"] is False


def test_los_campos_de_otro_tipo_se_descartan(cliente):
    alfajor = nuevo_producto(cliente)
    promo = guardar(cliente, [alfajor], tipo="porcentaje", porcentaje=20, precio=500).json()
    assert (promo["porcentaje"], promo["precio"], promo["lleva"]) == (20, None, None)


@pytest.mark.parametrize(
    "cambios",
    [
        {"paga": None},
        {"paga": 2},
        {"tipo": "cantidad_precio", "cantidad": 3},
        {"tipo": "porcentaje", "porcentaje": 100},
        {"tipo": "combo", "precio": 100000},
        {"nombre": "   "},
    ],
)
def test_regla_incompleta_da_422(cliente, cambios):
    alfajor = nuevo_producto(cliente)
    assert guardar(cliente, [alfajor], **cambios).status_code == 422


def test_combo_de_dos_iguales_vale(cliente):
    cafe = nuevo_producto(cliente)
    respuesta = cliente.put(
        f"/api/promos/{uuid.uuid4()}",
        json={
            "nombre": "Dos cafés",
            "tipo": "combo",
            "precio": 300000,
            "productos": [{"producto_id": cafe["id"], "cantidad": 2}],
        },
    )
    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["productos"][0]["cantidad"] == 2


def test_producto_repetido_o_inexistente_da_422(cliente):
    alfajor = nuevo_producto(cliente)
    assert guardar(cliente, [alfajor, alfajor]).status_code == 422
    assert guardar(cliente, [{"id": str(uuid.uuid4())}]).status_code == 422


def test_guardar_de_nuevo_reemplaza_los_productos(cliente):
    alfajor = nuevo_producto(cliente)
    chicle = nuevo_producto(cliente, codigo_barras="2", nombre="Chicle")
    promo_id = str(uuid.uuid4())
    guardar(cliente, [alfajor, chicle], promo_id)
    promo = guardar(cliente, [chicle], promo_id, nombre="2x1 en chicles").json()
    assert [p["producto_id"] for p in promo["productos"]] == [chicle["id"]]
    assert len(cliente.get("/api/promos").json()) == 1


# Dos locales del mismo dueño y uno de otro.
@pytest.fixture
def locales(sesion, kiosko, cliente, con_clave):
    sesion.refresh(kiosko)
    otro = Kiosko(nombre="Otro local", creado_en=kiosko.creado_en + timedelta(days=1))
    ajeno = Kiosko(nombre="Local ajeno", creado_en=kiosko.creado_en + timedelta(days=2))
    duenio = Usuario(google_sub="1", email="duenio@example.com", nombre="Dueño")
    vecino = Usuario(google_sub="2", email="vecino@example.com", nombre="Vecino")
    sesion.add_all([otro, ajeno, duenio, vecino])
    sesion.flush()
    sesion.add_all(
        [
            Miembro(usuario_id=duenio.id, kiosko_id=kiosko.id, rol=Rol.DUENIO),
            Miembro(usuario_id=duenio.id, kiosko_id=otro.id, rol=Rol.DUENIO),
            Miembro(usuario_id=vecino.id, kiosko_id=ajeno.id, rol=Rol.DUENIO),
        ]
    )
    sesion.flush()
    return cliente_de(kiosko), cliente_de(otro), cliente_de(ajeno)


def test_para_todos_los_locales_copia_con_los_productos_de_cada_uno(locales):
    a, b, ajeno = locales
    alfajor_a = nuevo_producto(a, codigo_barras="779")
    pan_a = nuevo_producto(a, codigo_barras=None, nombre="Pan casero")
    alfajor_b = nuevo_producto(b, codigo_barras="779", nombre="Alfajor (otro nombre)")
    pan_b = nuevo_producto(b, codigo_barras=None, nombre="PAN CASERO")
    nuevo_producto(ajeno, codigo_barras="779")

    guardar(a, [alfajor_a, pan_a], todos_los_locales=True)

    [copia] = b.get("/api/promos").json()
    assert copia["todos_los_locales"] is True
    assert [p["producto_id"] for p in copia["productos"]] == [alfajor_b["id"], pan_b["id"]]
    assert ajeno.get("/api/promos").json() == []


def test_editar_una_copia_cambia_todas(locales):
    a, b, _ = locales
    nuevo_producto(b)
    guardar(a, [nuevo_producto(a)], todos_los_locales=True)
    copia = b.get("/api/promos").json()[0]

    guardar(
        b,
        [nuevo_producto(b, codigo_barras="2", nombre="Chicle")],
        copia["id"],
        todos_los_locales=True,
    )

    # En A no hay chicle: la promo queda sin productos y se apaga.
    [original] = a.get("/api/promos").json()
    assert (original["productos"], original["activa"]) == ([], False)


def test_reenviar_no_duplica_la_copia(locales):
    a, b, _ = locales
    alfajor = nuevo_producto(a)
    nuevo_producto(b)
    promo_id = str(uuid.uuid4())
    guardar(a, [alfajor], promo_id, todos_los_locales=True)
    guardar(a, [alfajor], promo_id, todos_los_locales=True)
    assert len(b.get("/api/promos").json()) == 1


def test_sin_los_productos_no_se_copia(locales):
    a, b, _ = locales
    guardar(a, [nuevo_producto(a)], todos_los_locales=True)
    assert b.get("/api/promos").json() == []


def test_pasar_a_un_solo_local_apaga_las_copias(locales):
    a, b, _ = locales
    alfajor = nuevo_producto(a)
    nuevo_producto(b)
    promo_id = str(uuid.uuid4())
    guardar(a, [alfajor], promo_id, todos_los_locales=True)

    guardar(a, [alfajor], promo_id)

    [copia] = b.get("/api/promos").json()
    assert (copia["activa"], copia["todos_los_locales"]) == (False, False)
    assert a.get("/api/promos").json()[0]["activa"] is True


def test_no_se_pisa_la_promo_de_otro_local(locales):
    a, b, _ = locales
    promo_id = str(uuid.uuid4())
    guardar(a, [nuevo_producto(a)], promo_id)
    assert guardar(b, [nuevo_producto(b)], promo_id).status_code == 404
