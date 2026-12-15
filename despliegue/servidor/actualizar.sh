#!/bin/sh
# Corre en el VPS cada 5 minutos (kioskardo-actualizar.timer): si cambió main en GitHub, sube esa
# versión; si no arranca, vuelve a la anterior y no reintenta esa misma.
set -eu
RAMA=${RAMA:-main}
ESTADO=/var/lib/kioskardo-actualizar
REPO=$ESTADO/repo
APP=/srv/kioskardo

[ -d "$REPO/.git" ] || git clone -q --branch "$RAMA" https://github.com/nicovazzoler/kioskardo.git "$REPO"
git -C "$REPO" fetch -q origin "$RAMA"
nueva=$(git -C "$REPO" rev-parse "origin/$RAMA")
actual=$(cat "$ESTADO/subida" 2>/dev/null || echo ninguna)
descartada=$(cat "$ESTADO/descartada" 2>/dev/null || echo ninguna)
[ "$nueva" = "$actual" ] || [ "$nueva" = "$descartada" ] && exit 0

# Adentro de un "if", sh no corta con set -e: por eso cada paso lleva su "|| return 1".
instalar() {
  git -C "$REPO" checkout -q --force --detach "$1" || return 1
  if [ ! -f "$REPO/despliegue/compose.yaml" ]; then
    echo "$1 no trae despliegue/compose.yaml"
    return 1
  fi
  copia=$(mktemp -d)
  git -C "$REPO" ls-files -- backend frontend Dockerfile .dockerignore |
    rsync -a --files-from=- "$REPO/" "$copia/codigo/" &&
    rsync -a --exclude .claude --exclude servidor "$REPO/despliegue/" "$copia/" &&
    rsync -a --delete --chown=nicooss:nicooss --filter "P .env" "$copia/" "$APP/"
  hecho=$?
  rm -rf "$copia"
  [ "$hecho" -eq 0 ] || return 1
  (cd "$APP" && docker compose up -d --build --wait --remove-orphans)
}

echo "subiendo $nueva (estaba $actual)"
if instalar "$nueva"; then
  echo "$nueva" > "$ESTADO/subida"
  echo "listo: $nueva"
  exit 0
fi

echo "$nueva" > "$ESTADO/descartada"
echo "falló $nueva: queda descartada hasta que haya otra versión en $RAMA"
if [ "$actual" != ninguna ]; then
  if instalar "$actual"; then echo "volví a $actual"; else echo "tampoco arrancó $actual: revisar a mano"; fi
fi
exit 1
