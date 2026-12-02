#!/usr/bin/env bash
# Start dockerized deps + official Uwazi GHCR image (Postgres-core), then seed polls.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

UWAZI_DIR="${ROOT}/.uwazi"
COMPOSE=(docker compose -f docker/compose.yml)
DB_NAME="${DATABASE_NAME:-uwazi_polls_ci}"
# GHCR tag: latest is promoted on each production release. Pin e.g. UWAZI_VERSION=1.229.366
export UWAZI_VERSION="${UWAZI_VERSION:-latest}"
export DATABASE_NAME="$DB_NAME"
export INDEX_NAME="${INDEX_NAME:-$DB_NAME}"
export POLL_BASE_URL="${POLL_BASE_URL:-http://127.0.0.1:3000}"
export POLL_USERNAME="${POLL_USERNAME:-admin}"
export POLL_PASSWORD="${POLL_PASSWORD:-change this password now}"

mkdir -p "$UWAZI_DIR"/{log,uploaded_documents,custom_uploads,temporal_files}
chmod -R a+rwX "$UWAZI_DIR/log" "$UWAZI_DIR/uploaded_documents" \
  "$UWAZI_DIR/custom_uploads" "$UWAZI_DIR/temporal_files" 2>/dev/null || true

uwazi_run() {
  # One-shot on the compose network. --user root: corepack enable needs /usr/local.
  "${COMPOSE[@]}" run --rm --no-deps --user root \
    -e "DATABASE_NAME=$DB_NAME" \
    -e "INDEX_NAME=$DB_NAME" \
    -e "FEATURE_FLAG_POSTGRES_CORE=true" \
    "$@"
}

echo "==> docker compose up (deps)"
"${COMPOSE[@]}" up -d mongo elasticsearch redis postgres
"${COMPOSE[@]}" up mongo-init >/dev/null 2>&1 || true

echo "==> waiting for elasticsearch"
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:9200 >/dev/null 2>&1; then
    echo "elasticsearch ready"
    break
  fi
  sleep 2
  if [[ "$i" -eq 60 ]]; then
    echo "elasticsearch did not become ready"
    exit 1
  fi
done

echo "==> waiting for mongo replica set"
for i in $(seq 1 60); do
  if "${COMPOSE[@]}" exec -T mongo \
    mongosh --quiet --eval 'try { quit(rs.status().ok === 1 ? 0 : 1) } catch (e) { quit(1) }' \
    >/dev/null 2>&1; then
    echo "mongo replica ready"
    break
  fi
  "${COMPOSE[@]}" up mongo-init >/dev/null 2>&1 || true
  sleep 2
  if [[ "$i" -eq 60 ]]; then
    echo "mongo replica did not become ready"
    exit 1
  fi
done

echo "==> waiting for postgres"
for i in $(seq 1 60); do
  if "${COMPOSE[@]}" exec -T postgres pg_isready -U admin -d uwazi_development >/dev/null 2>&1; then
    echo "postgres ready"
    break
  fi
  sleep 2
  if [[ "$i" -eq 60 ]]; then
    echo "postgres did not become ready"
    exit 1
  fi
done

echo "==> pull Uwazi image (ghcr.io/huridocs/uwazi:$UWAZI_VERSION)"
"${COMPOSE[@]}" pull uwazi

echo "==> Postgres schema (yarn migrate --new)"
# Empty PG starts at schema v0: migrate --new applies the current schema (and any
# no-op data steps). The committed blank_state.uwazidump is data-only and must
# match that schema version — it is not a full DB substitute.
uwazi_run --entrypoint sh uwazi -c "
  set -euo pipefail
  corepack enable
  yarn migrate --new
"

echo "==> Postgres blank-state restore (default tenant)"
# Production CLI requires MONGO_URI + REDIS_HOST (compose provides them).
uwazi_run --entrypoint sh uwazi -c "
  set -euo pipefail
  corepack enable
  yarn uwazi db blank-state restore --tenant default --force
"

echo "==> starting Uwazi backend (postgresCore)"
"${COMPOSE[@]}" up -d uwazi

echo "==> waiting for HTTP"
for i in $(seq 1 90); do
  code="$(curl -sS -o /tmp/uwazi-health.out -w '%{http_code}' "$POLL_BASE_URL/api/settings" || true)"
  if [[ "$code" =~ ^[12345][0-9][0-9]$ ]]; then
    echo "Uwazi is up (HTTP $code)"
    break
  fi
  # Fail fast if the backend container exited (e.g. migration gate).
  if ! "${COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -qx uwazi; then
    echo "Uwazi container is not running (HTTP '${code:-none}'); logs:"
    "${COMPOSE[@]}" logs --tail=80 uwazi || true
    exit 1
  fi
  sleep 2
  if [[ "$i" -eq 90 ]]; then
    echo "Uwazi did not become ready (last HTTP '${code:-none}'); body:"
    head -c 500 /tmp/uwazi-health.out || true
    echo
    echo "last log lines:"
    tail -n 80 "$UWAZI_DIR/log/server.log" 2>/dev/null \
      || "${COMPOSE[@]}" logs --tail=80 uwazi || true
    exit 1
  fi
done

echo "==> seed poll schema + pages"
yarn seed

echo "ci-up complete (UWAZI_VERSION=$UWAZI_VERSION, postgresCore=true)"
