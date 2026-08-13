#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
mkdir -p backups

timestamp="$(date +%Y%m%d-%H%M%S)"
output="backups/iron-transformation-${timestamp}.sql"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' > "$output"
echo "Database backup created: $output"
echo "Uploaded images remain in the Docker volume 'uploads_data'."