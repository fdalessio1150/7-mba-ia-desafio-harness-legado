# Identidade e estado de uma cópia do Balcão (clone ou worktree).
# Tudo o que a cópia sobe é guardado em .balcao/, dentro da própria cópia.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
STATE_DIR="$ROOT/.balcao"
PID_DIR="$STATE_DIR/pids"
LOG_DIR="$STATE_DIR/logs"
UPLOAD_DIR="$STATE_DIR/uploads"
PORTS_FILE="$STATE_DIR/ports.env"
LIB="$ROOT/scripts/lib"

# Nome do projeto no docker compose: pasta da cópia + hash do caminho completo,
# para que duas cópias com o mesmo nome de pasta não dividam o Postgres.
copy_slug="$(basename "$ROOT" | tr 'A-Z' 'a-z' | tr -c 'a-z0-9\n' '-')"
copy_hash="$(printf '%s' "$ROOT" | cksum | cut -d' ' -f1)"
COMPOSE_PROJECT="balcao-${copy_slug}-${copy_hash}"

compose() {
  docker compose -p "$COMPOSE_PROJECT" -f "$ROOT/docker-compose.yml" "$@"
}

say() { printf '==> %s\n' "$*"; }
fail() { printf 'ERRO: %s\n' "$*" >&2; exit 1; }

# O grupo pertence a esta cópia se algum processo dele roda a partir dela.
group_is_ours() {
  ps -A -o pgid=,command= | awk -v g="$1" '$1 == g' | grep -q -- "$ROOT/"
}

# Encerra o grupo de processos inteiro de cada serviço (npm, sh, tsx e node).
stop_services() {
  [ -d "$PID_DIR" ] || return 0
  for pid_file in "$PID_DIR"/*.pid; do
    [ -e "$pid_file" ] || continue
    name="$(basename "$pid_file" .pid)"
    pgid="$(cat "$pid_file")"
    if kill -0 -- "-$pgid" 2>/dev/null && group_is_ours "$pgid"; then
      say "encerrando $name (grupo $pgid)"
      kill -TERM -- "-$pgid" 2>/dev/null || true
      for _ in 1 2 3 4 5 6 7 8 9 10; do
        kill -0 -- "-$pgid" 2>/dev/null || break
        sleep 1
      done
      kill -KILL -- "-$pgid" 2>/dev/null || true
    fi
    rm -f "$pid_file"
  done
}
