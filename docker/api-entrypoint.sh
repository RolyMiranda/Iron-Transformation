#!/bin/sh
set -eu

if [ "${DB_MIGRATE_ON_START:-true}" = "true" ]; then
  echo "Applying database schema..."
  attempts=0
  until pnpm --filter @workspace/db run push; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
      echo "Database was not ready after 60 seconds." >&2
      exit 1
    fi
    echo "Database not ready yet; retrying in 2 seconds ($attempts/30)..."
    sleep 2
  done
fi

exec node --enable-source-maps ./artifacts/api-server/dist/index.mjs