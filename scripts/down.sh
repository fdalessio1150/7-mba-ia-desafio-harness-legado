#!/usr/bin/env bash
# Derruba tudo o que o npm run up desta cópia subiu, sem tocar em outras cópias.
# Os dados do banco e os anexos ficam guardados para a próxima subida.
set -euo pipefail
source "$(dirname "$0")/lib/common.sh"
cd "$ROOT"

stop_services
say "derrubando o Postgres ($COMPOSE_PROJECT)"
compose down > /dev/null 2>&1 || fail "não consegui derrubar o projeto $COMPOSE_PROJECT do docker compose"
say "cópia $ROOT derrubada"
