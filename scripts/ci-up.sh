#!/usr/bin/env bash
# Start dockerized deps + official Uwazi GHCR image, blank-state, then seed polls.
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
# Image runs as uid uwazi; keep bind mounts writable.
chmod -R a+rwX "$UWAZI_DIR/log" "$UWAZI_DIR/uploaded_documents" \
  "$UWAZI_DIR/custom_uploads" "$UWAZI_DIR/temporal_files" 2>/dev/null || true

ensure_mongo_cli() {
  local arch host_arch tools_arch mongosh_arch
  host_arch="$(uname -m)"
  case "$host_arch" in
    x86_64)
      tools_arch=x86_64
      mongosh_arch=x64
      ;;
    aarch64|arm64)
      tools_arch=arm64
      mongosh_arch=arm64
      ;;
    *)
      echo "unsupported arch for mongodb cli: $host_arch"
      exit 1
      ;;
  esac

  local bin_dir="$UWAZI_DIR/mongodb-cli/bin"
  mkdir -p "$bin_dir"
  export PATH="$bin_dir:$PATH"

  if ! command -v mongorestore >/dev/null 2>&1; then
    echo "==> installing MongoDB Database Tools (mongorestore)"
    local tools_ver="${MONGODB_TOOLS_VERSION:-100.12.0}"
    local tools_dist="mongodb-database-tools-ubuntu2204-${tools_arch}-${tools_ver}"
    local tools_url="https://fastdl.mongodb.org/tools/db/${tools_dist}.tgz"
    local tools_dest="$UWAZI_DIR/mongodb-cli/tools"
    mkdir -p "$tools_dest"
    curl -fsSL "$tools_url" -o "$tools_dest/tools.tgz"
    tar -xzf "$tools_dest/tools.tgz" -C "$tools_dest" --strip-components=1
    ln -sfn "$tools_dest/bin/"* "$bin_dir/"
  fi

  if ! command -v mongosh >/dev/null 2>&1; then
    echo "==> installing mongosh"
    local sh_ver="${MONGOSH_VERSION:-2.5.0}"
    local sh_dist="mongosh-${sh_ver}-linux-${mongosh_arch}"
    local sh_url="https://downloads.mongodb.com/compass/${sh_dist}.tgz"
    local sh_dest="$UWAZI_DIR/mongodb-cli/mongosh"
    mkdir -p "$sh_dest"
    curl -fsSL "$sh_url" -o "$sh_dest/mongosh.tgz"
    tar -xzf "$sh_dest/mongosh.tgz" -C "$sh_dest" --strip-components=1
    ln -sfn "$sh_dest/bin/mongosh" "$bin_dir/mongosh"
  fi

  command -v mongorestore >/dev/null
  command -v mongosh >/dev/null
  echo "mongorestore at $(command -v mongorestore)"
  echo "mongosh at $(command -v mongosh)"
}

uwazi_run() {
  # One-shot on the compose network with host mongocli tools on PATH.
  # --user root: corepack enable / yarn (blank_state migrate) need write under /usr/local.
  "${COMPOSE[@]}" run --rm --no-deps --user root \
    -v "$UWAZI_DIR/mongodb-cli/bin:/mongo-tools:ro" \
    -e "PATH=/mongo-tools:/usr/local/bin:/usr/bin:/bin" \
    -e "DATABASE_NAME=$DB_NAME" \
    -e "INDEX_NAME=$DB_NAME" \
    "$@"
}

ensure_mongo_cli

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

echo "==> blank-state + migrate --new + reindex ($DB_NAME)"
# blank_state.sh invokes yarn migrate / reindex; enable Corepack Yarn in the image.
uwazi_run --entrypoint sh uwazi -c "
  set -euo pipefail
  corepack enable
  node scripts/bash.js ./database/blank_state.sh \"$DB_NAME\" mongo --force --new
"

echo "==> starting Uwazi backend"
"${COMPOSE[@]}" up -d uwazi

echo "==> waiting for HTTP"
for i in $(seq 1 90); do
  code="$(curl -sS -o /tmp/uwazi-health.out -w '%{http_code}' "$POLL_BASE_URL/api/settings" || true)"
  if [[ "$code" =~ ^[12345][0-9][0-9]$ ]]; then
    echo "Uwazi is up (HTTP $code)"
    break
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

echo "ci-up complete (UWAZI_VERSION=$UWAZI_VERSION)"
