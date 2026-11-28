#!/usr/bin/env bash
# Construye la imagen del truco y la publica en /truco por Tailscale Funnel.
# El stack se crea en Portainer (ver deploy/README.md). Correr con sudo.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Correr con sudo"; exit 1; }
cd "$(dirname "$0")/.."
docker build -t truco:latest .
tailscale funnel --bg --set-path /truco http://127.0.0.1:2568
tailscale funnel status
