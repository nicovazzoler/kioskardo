"""Aviso al admin por Telegram cuando llega un pedido de alta. Sin TELEGRAM_TOKEN no hace nada."""

import json
import logging
import urllib.request

from app.config import config

log = logging.getLogger(__name__)


def avisar_pedido(nombre_local: str, pendientes: int) -> None:
    # Solo el nombre del local: el nombre y el email de quien pide no salen hacia Telegram.
    texto = (
        f"Nuevo pedido de alta: {nombre_local}.\nPendientes: {pendientes}. Se aprueban en /sistema."
    )
    enviar_telegram(texto)


def enviar_telegram(texto: str) -> None:
    if not config.telegram_token or not config.telegram_chat_id:
        return
    pedido = urllib.request.Request(
        f"https://api.telegram.org/bot{config.telegram_token}/sendMessage",
        data=json.dumps({"chat_id": config.telegram_chat_id, "text": texto}).encode(),
        headers={"Content-Type": "application/json"},
    )
    # Corre después de responder: si Telegram no contesta, el pedido de alta igual quedó guardado.
    try:
        with urllib.request.urlopen(pedido, timeout=10):
            pass
    except OSError as error:
        log.warning("No se pudo avisar por Telegram: %s", type(error).__name__)
