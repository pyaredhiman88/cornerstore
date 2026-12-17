#!/bin/sh
# Go back to the version that ran before the last release. No build: the images are already here.
set -eu
cd "$HOME/cornerstore"
for s in api web storefront; do
  docker tag "cornerstore-$s:previous" "cornerstore-$s:latest"
done
docker compose up -d --no-build
echo "rolled back"
