import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI

from app.config import config, es_base_local, requiere_sesion
from app.demo import mantener_demo
from app.errores import iniciar_sentry
from app.frontend import servir_frontend
from app.kiosko import obtener_kiosko_id
from app.rutas import (
    cajas,
    cuenta,
    dispositivos,
    empleados,
    exportar,
    kioskos,
    miembros,
    productos,
    promos,
    sesion,
    sincronizar,
    sistema,
    ventas,
    vivo,
)

if not requiere_sesion() and not config.modo_demo and not es_base_local(config.database_url):
    raise RuntimeError(
        "Falta GOOGLE_CLIENT_ID o CLAVE_ACCESO: sin ellos cualquiera con la URL podría usar la API."
    )

iniciar_sentry()


@asynccontextmanager
async def ciclo_de_vida(_: FastAPI):
    tarea = asyncio.create_task(mantener_demo()) if config.modo_demo else None
    yield
    if tarea:
        tarea.cancel()


app = FastAPI(title="Kioskardo API", lifespan=ciclo_de_vida)
protegida = [Depends(obtener_kiosko_id)]
app.include_router(productos.router, dependencies=protegida)
app.include_router(promos.router, dependencies=protegida)
app.include_router(cajas.router, dependencies=protegida)
app.include_router(ventas.router, dependencies=protegida)
app.include_router(sincronizar.router, dependencies=protegida)
app.include_router(kioskos.router, dependencies=protegida)
app.include_router(empleados.router, dependencies=protegida)
app.include_router(dispositivos.router, dependencies=protegida)
app.include_router(miembros.router, dependencies=protegida)
app.include_router(exportar.router, dependencies=protegida)
app.include_router(sesion.router)
app.include_router(cuenta.router)
app.include_router(sistema.router)
# Sin `protegida`: pide la clave en su primer mensaje (ver rutas/vivo.py).
app.include_router(vivo.router)


@app.get("/api/salud")
def salud() -> dict[str, bool]:
    return {"ok": True}


@app.get("/api/config")
def config_publica() -> dict[str, str | bool | None]:
    """Lo que el frontend necesita antes de entrar: cómo se entra a este servidor."""
    return {
        "google_client_id": config.google_client_id,
        "clave": config.clave_acceso is not None,
        "demo": config.modo_demo,
        "contacto": config.contacto_email,
        "sentry_dsn": config.sentry_dsn,
    }


# Va al final: su ruta comodín no tiene que tapar las de la API.
if config.frontend_dist:
    servir_frontend(app, Path(config.frontend_dist))
