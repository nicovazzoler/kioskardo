import uuid
from decimal import Decimal

import pytest

from app.descuentos import descuento_maximo
from app.esquemas import VentaItemCrear
from app.modelos import Promo, PromoProducto, TipoPromo
from tests.test_cajas import resumen
from tests.test_productos import nuevo_producto
from tests.test_promos import guardar
from tests.test_ventas import item, pago


def vender(cliente, caja, items, descuentos, pagos, creado_en="2026-09-30T10:00:00-03:00"):
    return cliente.put(
        f"/api/ventas/{uuid.uuid4()}",
        json={
            "caja_id": caja["id"],
            "creado_en": creado_en,
            "items": items,
            "pagos": pagos,
            "descuentos": descuentos,
        },
    )


def descuento(promo_id, monto, nombre="2x1 en alfajores"):
    return {"id": str(uuid.uuid4()), "promo_id": str(promo_id), "nombre": nombre, "monto": monto}


@pytest.fixture
def dos_por_uno(cliente):
    """Un alfajor de $500 y una promo 2x1 que vence el 30/09."""
    alfajor = nuevo_producto(cliente)
    promo_id = uuid.uuid4()
    respuesta = guardar(cliente, [alfajor], promo_id=promo_id, hasta="2026-09-30")
    assert respuesta.status_code == 200, respuesta.text
    return alfajor, promo_id


def test_venta_con_promo_resta_del_total_y_del_resumen(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno
    respuesta = vender(
        cliente, caja, [item(alfajor, cantidad=2)], [descuento(promo_id, 50000)], [pago(50000)]
    )
    assert respuesta.status_code == 200, respuesta.text
    venta = respuesta.json()
    assert venta["total"] == 50000
    assert [(d["nombre"], d["monto"]) for d in venta["descuentos"]] == [("2x1 en alfajores", 50000)]

    datos = resumen(cliente, caja)
    assert (datos["total_ventas"], datos["descuentos"]) == (50000, 50000)


def test_los_pagos_tienen_que_cubrir_el_total_con_descuento(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno
    respuesta = vender(
        cliente, caja, [item(alfajor, cantidad=2)], [descuento(promo_id, 50000)], [pago(100000)]
    )
    assert respuesta.status_code == 422


def test_descuento_mayor_al_de_la_promo_da_422(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno
    # Con 3 alfajores el 2x1 regala uno solo.
    respuesta = vender(
        cliente, caja, [item(alfajor, cantidad=3)], [descuento(promo_id, 100000)], [pago(50000)]
    )
    assert respuesta.status_code == 422
    assert "mayor al que da la promo" in respuesta.json()["detail"]


def test_vigencia_contra_el_dia_de_la_venta(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno

    def con_fecha(creado_en):
        items = [item(alfajor, cantidad=2)]
        return vender(cliente, caja, items, [descuento(promo_id, 50000)], [pago(50000)], creado_en)

    # 23:30 del 30/09 en Argentina ya es 1/10 en UTC: todavía vale.
    assert con_fecha("2026-10-01T02:30:00Z").status_code == 200
    vencida = con_fecha("2026-10-01T10:00:00-03:00")
    assert vencida.status_code == 422
    assert "vencido" in vencida.json()["detail"]


def test_una_promo_pausada_despues_igual_acepta_la_venta(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno
    guardar(cliente, [alfajor], promo_id=promo_id, hasta="2026-09-30", activa=False)
    respuesta = vender(
        cliente, caja, [item(alfajor, cantidad=2)], [descuento(promo_id, 50000)], [pago(50000)]
    )
    assert respuesta.status_code == 200, respuesta.text


def test_promo_inexistente_da_422(cliente, caja):
    alfajor = nuevo_producto(cliente)
    respuesta = vender(
        cliente, caja, [item(alfajor, cantidad=2)], [descuento(uuid.uuid4(), 100)], [pago(99900)]
    )
    assert respuesta.status_code == 422
    assert "no existe" in respuesta.json()["detail"]


def test_la_misma_promo_dos_veces_da_422(cliente, caja, dos_por_uno):
    alfajor, promo_id = dos_por_uno
    dos = [descuento(promo_id, 100), descuento(promo_id, 100)]
    respuesta = vender(cliente, caja, [item(alfajor, cantidad=4)], dos, [pago(199800)])
    assert respuesta.status_code == 422


# Los mismos casos que frontend/src/lib/aplicarPromos.test.ts: las dos cuentas tienen que dar igual.
A, B = uuid.uuid4(), uuid.uuid4()


def linea(producto_id, precio, cantidad=1):
    cantidad = Decimal(str(cantidad))
    return VentaItemCrear(
        id=uuid.uuid4(),
        producto_id=producto_id,
        nombre="x",
        precio_unitario=precio,
        cantidad=cantidad,
        subtotal=round(precio * cantidad),
    )


def promo(tipo, productos, **regla):
    return Promo(
        tipo=tipo,
        productos=[PromoProducto(producto_id=p, cantidad=c) for p, c in productos],
        **regla,
    )


@pytest.mark.parametrize(
    ("promo", "lineas", "esperado"),
    [
        (
            promo(TipoPromo.LLEVA_PAGA, [(A, 1), (B, 1)], lleva=2, paga=1),
            [linea(A, 1000, 3), linea(B, 600)],
            1600,
        ),
        (
            promo(TipoPromo.CANTIDAD_PRECIO, [(A, 1), (B, 1)], cantidad=3, precio=6500),
            [linea(A, 2500, 4), linea(B, 2400)],
            1000,
        ),
        (
            promo(TipoPromo.PORCENTAJE, [(A, 1), (B, 1)], porcentaje=20),
            [linea(A, 1234), linea(B, 10000, 0.255)],
            757,
        ),
        (
            promo(TipoPromo.COMBO, [(A, 2), (B, 1)], precio=2500),
            [linea(A, 800, 5), linea(B, 1500, 3)],
            1200,
        ),
        (
            promo(TipoPromo.COMBO, [(A, 1), (B, 1)], precio=5000),
            [linea(A, 2000), linea(B, 1500)],
            0,
        ),
        (promo(TipoPromo.DESTACADO, [(A, 1)]), [linea(A, 2000, 2)], 0),
    ],
    ids=["lleva_paga", "cantidad_precio", "porcentaje", "combo", "combo_caro", "destacado"],
)
def test_descuento_maximo(promo, lineas, esperado):
    assert descuento_maximo(promo, lineas) == esperado
