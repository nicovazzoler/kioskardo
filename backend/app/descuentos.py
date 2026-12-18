from dataclasses import dataclass

from app.esquemas import VentaItemCrear
from app.modelos import Promo, TipoPromo

# Ningún kiosco vende diez mil unidades en una venta: el tope evita armar listas enormes.
TOPE_UNIDADES = 10_000


@dataclass(frozen=True)
class Pieza:
    producto_id: object
    precio: int
    contable: bool


def armar_piezas(items: list[VentaItemCrear]) -> list[Pieza]:
    """Cada unidad es una pieza. Lo pesado es una sola pieza que solo entra en el porcentaje."""
    piezas = []
    for item in items:
        if item.producto_id is None:
            continue
        if item.cantidad != item.cantidad.to_integral_value():
            piezas.append(Pieza(item.producto_id, item.subtotal, contable=False))
            continue
        unidades = min(int(item.cantidad), TOPE_UNIDADES)
        piezas.extend(Pieza(item.producto_id, item.precio_unitario, True) for _ in range(unidades))
    return piezas


def agrupar(piezas: list[Pieza], tamano: int) -> list[list[Pieza]]:
    completos = len(piezas) - len(piezas) % tamano
    return [piezas[i : i + tamano] for i in range(0, completos, tamano)]


def descuento_maximo(promo: Promo, items: list[VentaItemCrear]) -> int:
    """Lo que puede descontar la promo sola en esta venta. frontend/src/lib/aplicarPromos.ts
    hace la misma cuenta al vender: si cambia una, hay que cambiar la otra.
    """
    piezas = armar_piezas(items)
    ids = {p.producto_id for p in promo.productos}
    contables = sorted(
        (p for p in piezas if p.contable and p.producto_id in ids),
        key=lambda p: p.precio,
        reverse=True,
    )

    def precios(grupo: list[Pieza]) -> int:
        return sum(p.precio for p in grupo)

    match promo.tipo:
        case TipoPromo.LLEVA_PAGA:
            # En cada grupo se regalan las más baratas.
            return sum(precios(g[promo.paga :]) for g in agrupar(contables, promo.lleva))
        case TipoPromo.CANTIDAD_PRECIO:
            grupos = agrupar(contables, promo.cantidad)
            return sum(max(0, precios(g) - promo.precio) for g in grupos)
        case TipoPromo.PORCENTAJE:
            suma = precios([p for p in piezas if p.producto_id in ids])
            return (suma * promo.porcentaje + 50) // 100
        case TipoPromo.COMBO:
            por_producto = [
                (p.cantidad, [c for c in contables if c.producto_id == p.producto_id])
                for p in promo.productos
            ]
            combos = min(len(lista) // cantidad for cantidad, lista in por_producto)
            total = 0
            for i in range(combos):
                grupo = [
                    c for cant, lista in por_producto for c in lista[i * cant : (i + 1) * cant]
                ]
                total += max(0, precios(grupo) - promo.precio)
            return total
        case _:
            return 0
