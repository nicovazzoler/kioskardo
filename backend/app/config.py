import re

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

HOSTS_LOCALES = {"localhost", "127.0.0.1", "::1"}


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://kioskardo:kioskardo@localhost:5432/kioskardo"
    # Sin clave la API queda abierta, que sirve para desarrollar. Con base remota es obligatoria.
    clave_acceso: str | None = None
    # ID del cliente OAuth de Google. Con él, dueños y encargados entran con su cuenta de Google.
    google_client_id: str | None = None
    # Emails de Google que entran al panel del sistema, separados por coma.
    admin_emails: str | None = None
    # Mail que muestran las páginas de privacidad y términos para consultas y pedidos de borrado.
    contacto_email: str | None = None
    # Con esto los locales pedidos se abren en el momento; sin esto, los aprueba el admin.
    alta_automatica: bool = False
    # Bot de Telegram (lo crea @BotFather) y el chat al que avisa los pedidos de alta.
    telegram_token: str | None = None
    telegram_chat_id: str | None = None
    # A dónde van los errores del servidor y de los dispositivos. El de Sentry o uno compatible.
    sentry_dsn: str | None = None
    # Demo pública: no pide clave y vuelve a los datos de muestra al arrancar y cada noche.
    modo_demo: bool = False
    # Carpeta del frontend compilado (npm run build). Sin ella, el backend sirve solo la API.
    frontend_dist: str | None = None

    @field_validator("database_url")
    @classmethod
    def con_driver_psycopg(cls, url: str) -> str:
        # Railway la da como postgresql:// y SQLAlchemy, sin el "+psycopg", busca otro driver.
        return re.sub(r"^postgres(ql)?://", "postgresql+psycopg://", url)

    @field_validator(
        "clave_acceso",
        "google_client_id",
        "contacto_email",
        "frontend_dist",
        "telegram_token",
        "telegram_chat_id",
        "sentry_dsn",
    )
    @classmethod
    def vacio_es_none(cls, valor: str | None) -> str | None:
        return valor or None


def requiere_sesion() -> bool:
    """La demo y el desarrollo sin clave ni Google quedan abiertos, con un solo kiosko."""
    if config.modo_demo:
        return False
    return config.clave_acceso is not None or config.google_client_id is not None


def es_admin(email: str) -> bool:
    admins = {e.strip().lower() for e in (config.admin_emails or "").split(",") if e.strip()}
    return email.lower() in admins


def es_base_local(url: str) -> bool:
    return (make_url(url).host or "localhost") in HOSTS_LOCALES


config = Config()
