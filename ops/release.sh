#!/bin/sh
# Ship a new version. The images running now are kept as "previous", so we can go back.
set -eu
cd "$HOME/cornerstore"
for s in api web storefront; do
  if docker image inspect "cornerstore-$s:latest" > /dev/null 2>&1; then
    docker tag "cornerstore-$s:latest" "cornerstore-$s:previous"
  fi
done
docker compose up -d --build
echo "released"
