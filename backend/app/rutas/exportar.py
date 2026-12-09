import re
import unicodedata
from datetime import datetime

from fastapi import APIRouter, Response

from app.excel import ZONA, armar_excel
from app.kiosko import KioskoIdDep, SesionDep
from app.modelos import Kiosko

router = APIRouter(prefix="/api/exportar", tags=["exportar"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def nombre_de_archivo(local: str, ahora: datetime) -> str:
    # Sin acentos ni espacios: "Almacén Don José" → kioskardo-almacen-don-jose-2026-12-09.xlsx
    ascii_ = unicodedata.normalize("NFKD", local).encode("ascii", "ignore").decode()
    nombre = re.sub(r"[^a-z0-9]+", "-", ascii_.lower()).strip("-") or "local"
    return f"kioskardo-{nombre}-{ahora.astimezone(ZONA).date().isoformat()}.xlsx"


@router.get("")
def exportar(sesion: SesionDep, kiosko_id: KioskoIdDep) -> Response:
    kiosko = sesion.get(Kiosko, kiosko_id)
    archivo = nombre_de_archivo(kiosko.nombre, datetime.now(ZONA))
    return Response(
        armar_excel(sesion, kiosko_id),
        media_type=XLSX,
        headers={"Content-Disposition": f'attachment; filename="{archivo}"'},
    )
