#!/bin/sh
set -e
# Optional: Admin-Zugang für die PocketBase-Verwaltung (/_/) beim Start anlegen bzw. aktualisieren
if [ -n "$PB_ADMIN_EMAIL" ] && [ -n "$PB_ADMIN_PASSWORD" ]; then
  /pb/pocketbase superuser upsert "$PB_ADMIN_EMAIL" "$PB_ADMIN_PASSWORD" --dir=/pb/pb_data >/dev/null
fi
exec /pb/pocketbase serve --http=0.0.0.0:8090 --dir=/pb/pb_data \
  --publicDir=/pb/pb_public --migrationsDir=/pb/pb_migrations --hooksDir=/pb/pb_hooks
