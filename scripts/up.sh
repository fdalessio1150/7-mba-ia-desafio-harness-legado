#!/usr/bin/env bash
# Sobe o Balcão inteiro desta cópia: Postgres, dependências, migrations, seed,
# API, worker e front. Pode ser rodado de novo sem derrubar antes.
set -euo pipefail
source "$(dirname "$0")/lib/common.sh"
cd "$ROOT"

command -v docker >/dev/null || fail "Docker não encontrado"
docker info >/dev/null 2>&1 || fail "o Docker não está rodando"
node_major="$(node -p 'process.versions.node.split(".")[0]')"
[ "$node_major" -ge 22 ] || fail "o Balcão precisa do Node.js 22 ou superior (encontrado: $(node -v))"

mkdir -p "$PID_DIR" "$LOG_DIR" "$UPLOAD_DIR"

# 1. Se a cópia já estava no ar, encerra os serviços dela para subir de novo.
stop_services

# 2. Dependências: npm ci respeita o lockfile; só reinstala quando ele muda.
for dir in . api web; do
  [ -f "$dir/package-lock.json" ] || continue
  stamp="$STATE_DIR/install-$(basename "$(cd "$dir" && pwd)").stamp"
  lock_sum="$(cksum < "$dir/package-lock.json")"
  if [ ! -d "$dir/node_modules" ] || [ "$(cat "$stamp" 2>/dev/null)" != "$lock_sum" ]; then
    say "instalando dependências em $dir"
    (cd "$dir" && npm ci > "$LOG_DIR/install.log" 2>&1) || fail "npm ci em $dir falhou; veja $LOG_DIR/install.log"
    printf '%s' "$lock_sum" > "$stamp"
  fi
done

# 3. Portas da cópia: reaproveita as da última subida se continuarem livres.
API_PORT=4000 WEB_PORT=5173 DB_PORT=5432
[ -f "$PORTS_FILE" ] && source "$PORTS_FILE"
running_db_port="$(compose port db 5432 2>/dev/null | sed 's/.*://' || true)"
if [ -n "$running_db_port" ]; then
  DB_PORT="$running_db_port"
else
  DB_PORT="$(node "$LIB/free-port.mjs" "$DB_PORT")"
fi
API_PORT="$(node "$LIB/free-port.mjs" "$API_PORT" "$DB_PORT")"
WEB_PORT="$(node "$LIB/free-port.mjs" "$WEB_PORT" "$DB_PORT,$API_PORT")"
printf 'API_PORT=%s\nWEB_PORT=%s\nDB_PORT=%s\n' "$API_PORT" "$WEB_PORT" "$DB_PORT" > "$PORTS_FILE"

API_URL="http://localhost:$API_PORT"
WEB_URL="http://localhost:$WEB_PORT"
DATABASE_URL="postgresql://balcao:balcao@localhost:$DB_PORT/balcao"

# 4. Configuração da cópia: api/.env (a partir do .env.example) e web/.env.local.
[ -f api/.env ] || cp api/.env.example api/.env
node "$LIB/set-env.mjs" api/.env \
  "DATABASE_URL=$DATABASE_URL" \
  "DATABASE_URL_TEST=postgresql://balcao:balcao@localhost:$DB_PORT/balcao_test" \
  "PORT=$API_PORT" \
  "CORS_ORIGIN=$WEB_URL" \
  "UPLOAD_DIR=$UPLOAD_DIR"
node "$LIB/set-env.mjs" web/.env.local "VITE_API_URL=$API_URL" "WEB_PORT=$WEB_PORT"

# 5. Postgres desta cópia.
say "subindo o Postgres ($COMPOSE_PROJECT, porta $DB_PORT)"
BALCAO_DB_PORT="$DB_PORT" compose up -d --wait > "$LOG_DIR/db.log" 2>&1 || fail "o Postgres não subiu; veja $LOG_DIR/db.log"

# 6. Prisma Client, migrations e seed (a seed é idempotente).
say "migrando o banco e carregando a seed"
(
  cd api
  npx prisma generate > "$LOG_DIR/prisma.log" 2>&1
  npx prisma migrate deploy >> "$LOG_DIR/prisma.log" 2>&1
  npm run seed >> "$LOG_DIR/prisma.log" 2>&1
) || fail "migrations ou seed falharam; veja $LOG_DIR/prisma.log"

# 7. API, worker e front, cada um no seu grupo de processos.
start() {
  local name="$1" dir="$2"; shift 2
  : > "$LOG_DIR/$name.log"
  node "$LIB/spawn.mjs" "$PID_DIR/$name.pid" "$LOG_DIR/$name.log" "$ROOT/$dir" "$@"
}

say "subindo a API"
start api api npm run dev
node "$LIB/wait-http.mjs" "$API_URL/api/health" 60 || fail "a API não respondeu em $API_URL; veja $LOG_DIR/api.log"

say "subindo o worker de triagem"
start worker api npm run worker
sleep 2
kill -0 -- "-$(cat "$PID_DIR/worker.pid")" 2>/dev/null || fail "o worker caiu; veja $LOG_DIR/worker.log"

say "subindo o front"
start web web npm run dev
node "$LIB/wait-http.mjs" "$WEB_URL" 60 || fail "o front não respondeu em $WEB_URL; veja $LOG_DIR/web.log"

# 8. Hook de pre-commit (roda os gates antes de cada commit).
git -C "$ROOT" config core.hooksPath .githooks

cat <<INFO

Balcão no ar (cópia $ROOT)
  API:     $API_URL
  Front:   $WEB_URL
  Banco:   $DATABASE_URL (projeto docker compose $COMPOSE_PROJECT)
  Anexos:  $UPLOAD_DIR
  Logs:    $LOG_DIR
  Hook:    pre-commit ativo (.githooks/pre-commit roda npm run gates)
Para derrubar: npm run down
INFO
