#!/bin/sh
# Back up the store: the database, and the product photos. Keeps seven days.
set -eu
cd "$HOME/cornerstore"
STAMP=$(date +%Y-%m-%d-%H%M)
OUT="$HOME/backups"
mkdir -p "$OUT"

# the database, in pg_dump's own compressed format
docker compose exec -T db pg_dump -U cornerstore -Fc cornerstore > "$OUT/db-$STAMP.dump"

# the photos: Garage's records and its files, read only
docker compose exec -T storage /garage meta snapshot > /dev/null 2>&1
docker run --rm -v cornerstore_storage-meta:/meta:ro -v cornerstore_storage-data:/data:ro -v "$OUT":/out \
  alpine:3 tar czf "/out/photos-$STAMP.tar.gz" /meta /data

# older than seven days? gone
find "$OUT" -name 'db-*' -mtime +7 -delete
find "$OUT" -name 'photos-*' -mtime +7 -delete
echo "backup $STAMP done"
