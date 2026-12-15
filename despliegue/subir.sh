#!/bin/sh
# Sube Kioskardo al VPS y lo actualiza. Se corre desde la PC: sh despliegue/subir.sh
set -eu
cd "$(dirname "$0")/.."
VPS="nicooss@189.12.121.101"
SSH="ssh -i $HOME/.ssh/hostinger -o IdentitiesOnly=yes"

# Sólo lo que está en git (o por agregar): nada de .env, node_modules ni bases locales.
copia=$(mktemp -d)
trap 'rm -rf "$copia"' EXIT
git ls-files -co --exclude-standard -- backend frontend Dockerfile .dockerignore |
  rsync -a --files-from=- ./ "$copia/codigo/"
rsync -a --exclude .claude --exclude servidor despliegue/ "$copia/"

# El .env del VPS (si lo hay) queda: tiene la configuración que no va en git.
rsync -a --delete --filter "P .env" -e "$SSH" "$copia/" "$VPS:/srv/kioskardo/"
$SSH "$VPS" 'cd /srv/kioskardo && sudo docker compose up -d --build --wait --remove-orphans'
