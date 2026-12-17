#!/bin/sh
# The pipeline's only door into this server. Its two SSH keys may run this script and nothing else
# (command="cornerstore/ops/deploy.sh staging", or production, in .ssh/authorized_keys).
# The pipeline sends one thing: the commit to deploy.
set -eu
umask 077
cd "$HOME/cornerstore"
ENVIRONMENT=$1
TAG=${SSH_ORIGINAL_COMMAND:-}

# only a full commit id, nothing else
case "$TAG" in *[!0-9a-f]* | "") echo "not a commit id: $TAG"; exit 1 ;; esac
[ ${#TAG} -eq 40 ] || { echo "not a commit id: $TAG"; exit 1; }

case "$ENVIRONMENT" in
  staging) SERVICE=staging-api; VAR=STAGING_TAG ;;
  production) SERVICE=api; VAR=API_TAG ;;
  *) echo "unknown environment: $ENVIRONMENT"; exit 1 ;;
esac

# remember the tag where Compose reads it, then pull that image and start it
grep -v "^$VAR=" .env > .env.new || true
echo "$VAR=$TAG" >> .env.new && mv .env.new .env
docker compose pull --quiet "$SERVICE"
docker compose up -d "$SERVICE"

# wait until Docker's health check says yes
for i in $(seq 1 36); do
  STATUS=$(docker inspect -f '{{.State.Health.Status}}' "cornerstore-$SERVICE-1")
  if [ "$STATUS" = healthy ]; then echo "$ENVIRONMENT is running $TAG"; exit 0; fi
  sleep 5
done
echo "$ENVIRONMENT did not become healthy"
exit 1
