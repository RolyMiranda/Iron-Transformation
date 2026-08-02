#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

command -v docker >/dev/null 2>&1 || {
  echo "Docker is required. Install Docker Engine + Compose plugin first." >&2
  exit 1
}
docker compose version >/dev/null 2>&1 || {
  echo "Docker Compose plugin is required (run: docker compose version)." >&2
  exit 1
}

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env from .env.example."
fi

# A host shell variable wins over values from --env-file in Docker Compose.
# Do not accidentally reuse Replit's injected variables on an external host.
# Compose reads the project .env directly, so we do not `source` it here
# (passwords may contain shell metacharacters).
compose_env=(--env-file .env)

env_value() {
  local key="$1"
  sed -n "s/^${key}=//p" .env | tail -1
}

random_value() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 24
  else
    tr -dc 'A-Za-z0-9' </dev/urandom | head -c 48
  fi
}

update_env_value() {
  local key="$1"
  local value="$2"
  if grep -qE "^${key}=" .env; then
    sed -i.bak "s|^${key}=.*|${key}=${value}|" .env
    rm -f .env.bak
  else
    printf '\n%s=%s\n' "$key" "$value" >> .env
  fi
}

postgres_password="$(env_value POSTGRES_PASSWORD)"
session_secret="$(env_value SESSION_SECRET)"
admin_password="$(env_value ADMIN_PASSWORD)"

if [[ "$postgres_password" == "CHANGE_ME_DATABASE_PASSWORD" || -z "$postgres_password" ]]; then
  update_env_value POSTGRES_PASSWORD "$(random_value)"
fi
if [[ "$session_secret" == "CHANGE_ME_SESSION_SECRET" || -z "$session_secret" ]]; then
  update_env_value SESSION_SECRET "$(random_value)"
fi
if [[ "$admin_password" == "CHANGE_ME_ADMIN_PASSWORD" || -z "$admin_password" ]]; then
  generated_admin="$(random_value)"
  update_env_value ADMIN_PASSWORD "$generated_admin"
  echo
  echo "Generated ADMIN_PASSWORD (save it securely): $generated_admin"
fi

# Read the port after generated values are written.
app_port="$(sed -n 's/^APP_PORT=//p' .env | tail -1)"
app_port="${app_port:-80}"

echo "Building and starting Iron Transformation..."
# Explicitly remove common Replit variables so a host shell cannot override
# the values in the deployment's own .env file.
env -u DATABASE_URL \
    -u POSTGRES_DB -u POSTGRES_USER -u POSTGRES_PASSWORD \
    -u SESSION_SECRET -u ADMIN_PASSWORD -u APP_PORT \
    docker compose "${compose_env[@]}" up -d --build

echo
echo "Deployment complete."
echo "Open: http://localhost:${app_port}"
echo "Logs: ./scripts/logs.sh"
echo "Backup: ./scripts/backup.sh"