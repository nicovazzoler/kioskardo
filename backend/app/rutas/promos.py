import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.esquemas import PromoGuardar, PromoLeer
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Kiosko, Miembro, Producto, Promo, PromoProducto, Rol

router = APIRouter(prefix="/api/promos", tags=["promos"])

REGLA = ("nombre", "tipo", "lleva", "paga", "cantidad", "precio", "porcentaje", "hasta", "activa")


def a_lectura(promo: Promo) -> PromoLeer:
    return PromoLeer.model_validate(
        {
            **{campo: getattr(promo, campo) for campo in REGLA},
            "id": promo.id,
            "todos_los_locales": promo.grupo_id is not None,
            "productos": promo.productos,
        }
    )


@router.get("")
def listar_promos(sesion: SesionDep, kiosko_id: KioskoIdDep) -> list[PromoLeer]:
    promos = sesion.scalars(
        select(Promo).where(Promo.kiosko_id == kiosko_id).order_by(Promo.creado_en.desc())
    )
    return [a_lectura(promo) for promo in promos]


@router.put("/{promo_id}")
def guardar_promo(
    promo_id: uuid.UUID, datos: PromoGuardar, sesion: SesionDep, kiosko_id: KioskoIdDep
) -> PromoLeer:
    """Crea o actualiza, y si es para todos los locales actualiza también las copias."""
    promo = sesion.get(Promo, promo_id)
    if promo is not None and promo.kiosko_id != kiosko_id:
        raise HTTPException(404, "Promo no encontrada")

    ids = [p.producto_id for p in datos.productos]
    propios = sesion.scalars(
        select(Producto).where(Producto.id.in_(ids), Producto.kiosko_id == kiosko_id)
    ).all()
    if len(propios) != len(ids):
        raise HTTPException(422, "Hay productos que no son de este local")

    if promo is None:
        promo = Promo(id=promo_id, kiosko_id=kiosko_id)
        sesion.add(promo)
    grupo_anterior = promo.grupo_id
    aplicar(promo, datos, {p.producto_id: p.producto_id for p in datos.productos})

    if datos.todos_los_locales:
        promo.grupo_id = grupo_anterior or promo.id
        copiar_a_los_otros_locales(sesion, promo, datos, {p.id: p for p in propios})
    else:
        promo.grupo_id = None
        if grupo_anterior is not None:
            soltar_copias(sesion, grupo_anterior, promo.id)

    sesion.commit()
    return a_lectura(promo)


def aplicar(promo: Promo, datos: PromoGuardar, equivalente: dict[uuid.UUID, uuid.UUID]) -> None:
    """`equivalente`: producto de la promo -> el mismo en este local. Los que faltan se omiten."""
    for campo in REGLA:
        setattr(promo, campo, getattr(datos, campo))
    promo.productos = [
        PromoProducto(producto_id=equivalente[p.producto_id], cantidad=p.cantidad, orden=orden)
        for orden, p in enumerate(datos.productos)
        if p.producto_id in equivalente
    ]


def copiar_a_los_otros_locales(
    sesion: Session, promo: Promo, datos: PromoGuardar, originales: dict[uuid.UUID, Producto]
) -> None:
    copias = {
        copia.kiosko_id: copia
        for copia in sesion.scalars(select(Promo).where(Promo.grupo_id == promo.grupo_id))
    }
    for kiosko_id in locales_del_mismo_duenio(sesion, promo.kiosko_id):
        if kiosko_id == promo.kiosko_id:
            continue
        equivalente = buscar_equivalentes(sesion, kiosko_id, originales)
        copia = copias.get(kiosko_id)
        if copia is None:
            if not equivalente:
                continue
            # Id derivado del grupo: reenviar la misma request no crea una segunda copia.
            copia = Promo(
                id=uuid.uuid5(promo.grupo_id, str(kiosko_id)),
                kiosko_id=kiosko_id,
                grupo_id=promo.grupo_id,
            )
            sesion.add(copia)
        aplicar(copia, datos, equivalente)
        # Sin ninguno de los productos no tiene a qué aplicarse.
        if not copia.productos:
            copia.activa = False


def locales_del_mismo_duenio(sesion: Session, kiosko_id: uuid.UUID) -> list[uuid.UUID]:
    duenios = select(Miembro.usuario_id).where(
        Miembro.kiosko_id == kiosko_id, Miembro.rol == Rol.DUENIO
    )
    return sesion.scalars(
        select(Miembro.kiosko_id)
        .join(Kiosko, Kiosko.id == Miembro.kiosko_id)
        .where(
            Miembro.usuario_id.in_(duenios),
            Miembro.rol == Rol.DUENIO,
            Kiosko.de_baja_en.is_(None),
        )
        .distinct()
    ).all()


def buscar_equivalentes(
    sesion: Session, kiosko_id: uuid.UUID, originales: dict[uuid.UUID, Producto]
) -> dict[uuid.UUID, uuid.UUID]:
    """El mismo producto en otro local: por código de barras, y si no tiene, por nombre."""
    equivalente = {}
    for original in originales.values():
        condicion = (
            Producto.codigo_barras == original.codigo_barras
            if original.codigo_barras
            else func.lower(Producto.nombre) == original.nombre.lower()
        )
        encontrado = sesion.scalar(
            select(Producto.id).where(Producto.kiosko_id == kiosko_id, condicion).limit(1)
        )
        if encontrado is not None:
            equivalente[original.id] = encontrado
    return equivalente


def soltar_copias(sesion: Session, grupo_id: uuid.UUID, queda_id: uuid.UUID) -> None:
    """Pasó a ser de un solo local: las copias de los otros se apagan y dejan de seguirla."""
    for copia in sesion.scalars(select(Promo).where(Promo.grupo_id == grupo_id)):
        if copia.id != queda_id:
            copia.grupo_id = None
            copia.activa = False
