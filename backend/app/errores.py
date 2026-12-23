import re
from typing import Any

import sentry_sdk

from app.config import config

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")


def iniciar_sentry() -> None:
    """Manda los errores del servidor a Sentry, o a un servicio compatible, si hay SENTRY_DSN."""
    if not config.sentry_dsn:
        return
    sentry_sdk.init(
        dsn=config.sentry_dsn,
        # Ni el cuerpo de los pedidos (ventas, la credencial de Google) ni las variables locales.
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_bodies": [],
            "stack_frame_variables": False,
        },
        before_send=lambda evento, _: sin_emails(evento),
    )


# Un error de la base puede traer el dato que lo causó, por ejemplo el email de un encargado.
def sin_emails(valor: Any) -> Any:
    if isinstance(valor, str):
        return EMAIL.sub("[email]", valor)
    if isinstance(valor, dict):
        return {clave: sin_emails(v) for clave, v in valor.items()}
    if isinstance(valor, list | tuple):
        return [sin_emails(v) for v in valor]
    return valor
