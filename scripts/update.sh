#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

[[ -f .env ]] || {
  echo "No .env found. Run ./scripts/deploy.sh first." >&2
  exit 1
}

docker compose up -d --build
docker compose ps