#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

backup="${1:-}"
[[ -n "$backup" && -f "$backup" ]] || {
  echo "Usage: ./scripts/restore.sh backups/file.sql" >&2
  exit 1
}

echo "This replaces database rows with the selected backup: $backup"
read -r -p "Continue? [y/N] " answer
[[ "$answer" == "y" || "$answer" == "Y" ]] || exit 0

docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$backup"
echo "Database restored."