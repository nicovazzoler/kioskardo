#!/usr/bin/env bash
# Corre en el VPS todas las noches (kioskardo-backup.timer): copia la base oficial, prueba que se
# restaure igual, la cifra y la sube a Google Drive. Si algo falla, avisa por Telegram.
# Cómo instalarlo: backup/LEEME.md.
set -euo pipefail

APP=${APP:-/srv/kioskardo}
LOCAL=${LOCAL:-/var/backups/kioskardo}
TELEGRAM_API=${TELEGRAM_API:-https://api.telegram.org}
DIAS_LOCAL=7
DIAS_DRIVE=90

# Lee una variable del .env sin ejecutarlo. Descarta lo que no se ve al pegar (espacios, comillas,
# el fin de línea de Windows) y que haría inválida una clave que a la vista está bien.
leer() {
  sed -n "s/^[[:space:]]*$1[[:space:]]*=//p" "$APP/.env" 2>/dev/null | tail -n 1 | tr -d '\r' |
    sed 's/^[[:space:]]*//; s/[[:space:]]*$//; s/^["'\'']//; s/["'\'']$//'
}

CLAVE=$(leer BACKUP_CLAVE_PUBLICA)
DESTINO=$(leer BACKUP_DESTINO)
DESTINO=${DESTINO:-drive:kioskardo-backups}
TOKEN=$(leer TELEGRAM_TOKEN)
CHAT=$(leer TELEGRAM_CHAT_ID)

# El token va por stdin y no como argumento: así no aparece en la lista de procesos.
avisar() {
  [ -n "$TOKEN" ] && [ -n "$CHAT" ] || return 0
  printf 'url = "%s/bot%s/sendMessage"\n' "$TELEGRAM_API" "$TOKEN" |
    curl -fsS --max-time 20 -K - --data-urlencode "chat_id=$CHAT" --data-urlencode "text=$1" -o /dev/null ||
    echo "no se pudo avisar por Telegram" >&2
}

paso="revisar la configuración"
temporal=""
verificacion="kioskardo-verificacion-$$"
terminar() {
  codigo=$?
  [ -n "$temporal" ] && rm -f "$temporal" "$temporal.age"
  docker rm -f "$verificacion" >/dev/null 2>&1 || true
  if [ "$codigo" -ne 0 ]; then
    echo "FALLÓ al $paso" >&2
    avisar "Kioskardo: falló el backup de esta noche al $paso. Detalle en el VPS: journalctl -u kioskardo-backup"
  fi
}
trap terminar EXIT

for programa in docker age rclone curl; do
  command -v "$programa" >/dev/null || { echo "falta instalar $programa" >&2; exit 1; }
done
case "$CLAVE" in
  age1*) ;;
  *) echo "falta BACKUP_CLAVE_PUBLICA en $APP/.env (empieza con age1)" >&2; exit 1 ;;
esac
# Se prueba antes de copiar: si no, recién falla al cifrar, después de todo el trabajo.
# A stdout y no con -o: así no depende de qué hace age con un archivo de salida que ya existe.
age -r "$CLAVE" < /dev/null > /dev/null ||
  { echo "BACKUP_CLAVE_PUBLICA no es una clave válida: sacala de nuevo de la secreta (backup/LEEME.md, paso 2)" >&2; exit 1; }

cd "$APP"
oficial() { docker compose exec -T db-oficial "$@"; }

# Una línea por tabla: cuántas filas y la suma de un hash de cada fila. Si cambia un solo dato
# de cualquier columna, cambia la huella. El huso fijo hace que las fechas se escriban igual.
HUELLA="SELECT table_name || ' ' || (xpath('/row/h/text()', query_to_xml(format(
  'SELECT count(*) || '' '' || coalesce(sum(hashtextextended(t::text, 0)::numeric), 0) AS h FROM public.%I t',
  table_name), false, true, '')))[1]::text
FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
huella() { "$@" psql -X -v ON_ERROR_STOP=1 -tA -c "SET TimeZone TO 'UTC'" -c "$HUELLA" | grep -v '^SET$'; }

install -d -m 700 "$LOCAL"
sello=$(TZ=America/Argentina/Buenos_Aires date +%Y%m%d_%H%M)
temporal=$(mktemp "$LOCAL/.parcial.XXXXXX")

# La huella de antes y la de después tienen que coincidir: si se subió una venta en el medio,
# no sabríamos contra qué comparar la copia. Se reintenta un rato después.
paso="copiar la base"
for intento in 1 2 3 4 5; do
  antes=$(huella oficial env PGUSER=kioskardo PGDATABASE=kioskardo)
  oficial pg_dump -U kioskardo -d kioskardo --format=custom --no-owner --no-privileges > "$temporal"
  despues=$(huella oficial env PGUSER=kioskardo PGDATABASE=kioskardo)
  [ "$antes" = "$despues" ] && break
  [ "$intento" -eq 5 ] && { echo "la base cambió mientras se copiaba, 5 veces seguidas" >&2; exit 1; }
  sleep "${ESPERA_REINTENTO:-120}"
done
grep -q '^ventas ' <<< "$antes" || { echo "la copia no tiene la tabla ventas" >&2; exit 1; }

# Se restaura en una base descartable, sin red, con la misma imagen que la oficial.
paso="probar que la copia se restaura"
imagen=$(docker inspect --format '{{.Config.Image}}' "$(docker compose ps -q db-oficial)")
docker run -d --name "$verificacion" --network none -e POSTGRES_HOST_AUTH_METHOD=trust "$imagen" >/dev/null
# Por TCP y no por el socket: mientras se inicializa, Postgres arranca un servidor que solo
# escucha en el socket y después se reinicia.
for _ in $(seq 60); do
  docker exec "$verificacion" pg_isready -h 127.0.0.1 -U postgres -q && break
  sleep 1
done
docker exec -i "$verificacion" pg_restore -U postgres -d postgres --no-owner --no-privileges --exit-on-error < "$temporal"
restaurada=$(huella docker exec -i "$verificacion" env PGUSER=postgres PGDATABASE=postgres)
if [ "$restaurada" != "$antes" ]; then
  diff <(echo "$antes") <(echo "$restaurada") >&2 || true
  echo "la copia restaurada no da lo mismo que la base" >&2
  exit 1
fi
docker rm -f "$verificacion" >/dev/null

paso="cifrar la copia"
nombre="kioskardo_$sello.dump"
age -r "$CLAVE" -o "$temporal.age" "$temporal"

paso="subir la copia a Drive"
rclone copyto "$temporal.age" "$DESTINO/$nombre.age"
rclone delete "$DESTINO" --min-age "${DIAS_DRIVE}d" --include 'kioskardo_*.dump.age'

paso="guardar la copia local"
mv "$temporal" "$LOCAL/$nombre"
chmod 600 "$LOCAL/$nombre"
rm -f "$temporal.age"
temporal=""
find "$LOCAL" -maxdepth 1 -name 'kioskardo_*.dump' -mtime +"$DIAS_LOCAL" -delete

kb=$(( $(stat -c%s "$LOCAL/$nombre") / 1024 ))
ventas=$(awk '$1 == "ventas" { print $2 }' <<< "$antes")
locales=$(awk '$1 == "kioskos" { print $2 }' <<< "$antes")
echo "OK: $nombre, $kb KB, $locales locales, $ventas ventas, restauración probada"
{
  echo "$nombre"
  echo "$kb KB · $locales locales · $ventas ventas · restauración probada"
} > "$LOCAL/ULTIMO"

# Un aviso por semana aunque todo ande: si deja de llegar, el backup dejó de correr.
if [ "$(TZ=America/Argentina/Buenos_Aires date +%u)" = 1 ]; then
  avisar "Kioskardo: backup OK ($kb KB, $locales locales, $ventas ventas). Llega uno así cada lunes."
fi
