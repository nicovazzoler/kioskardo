#!/usr/bin/env bash
# Reemplaza la base oficial por un backup (.dump sin cifrar). Antes guarda la base como está,
# así que si el backup no era el que se quería, se vuelve corriendo esto con esa copia.
#   sudo restaurar-kioskardo /var/backups/kioskardo/kioskardo_20261222_0430.dump
set -Eeuo pipefail

APP=${APP:-/srv/kioskardo}
LOCAL=${LOCAL:-/var/backups/kioskardo}
ARCHIVO=$(realpath "${1:?falta el archivo .dump}")

case "$ARCHIVO" in
  *.age) echo "está cifrado: primero age -d (ver backup/LEEME.md)" >&2; exit 1 ;;
esac
cd "$APP"
oficial() { docker compose exec -T db-oficial "$@"; }

oficial pg_restore --list < "$ARCHIVO" > /dev/null || { echo "el archivo no es un backup que se pueda leer" >&2; exit 1; }

if [ "${CONFIRMAR:-}" != RESTAURAR ]; then
  echo "Esto reemplaza la base oficial por $(basename "$ARCHIVO"). Lo vendido después de ese backup se pierde."
  read -r -p "Escribí RESTAURAR para seguir: " respuesta
  [ "$respuesta" = RESTAURAR ] || { echo "no se tocó nada"; exit 1; }
fi

docker compose stop app-oficial
install -d -m 700 "$LOCAL"
anterior="$LOCAL/antes_de_restaurar_$(TZ=America/Argentina/Buenos_Aires date +%Y%m%d_%H%M%S).dump"
oficial pg_dump -U kioskardo -d kioskardo --format=custom --no-owner --no-privileges > "$anterior"
chmod 600 "$anterior"
echo "La base como estaba quedó en $anterior"

trap 'echo "FALLÓ: la app quedó parada. Para volver a como estaba: sudo restaurar-kioskardo $anterior" >&2' ERR
oficial dropdb -U kioskardo --force kioskardo
oficial createdb -U kioskardo kioskardo
oficial pg_restore -U kioskardo -d kioskardo --no-owner --no-privileges --exit-on-error < "$ARCHIVO"
trap - ERR

docker compose up -d --wait app-oficial
echo "Listo: la base oficial es $(basename "$ARCHIVO")."
