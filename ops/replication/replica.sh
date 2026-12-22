#!/bin/sh
# The replica's start: the first time, copy the whole primary (pg_basebackup), and -R writes the settings that make this
# copy a follower. Every time after: start, and keep replaying the primary's log.
set -e
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  until pg_isready -h db -U cornerstore; do sleep 1; done
  PGPASSWORD=practice pg_basebackup -h db -U replicator -D "$PGDATA" -R -X stream
  chmod 700 "$PGDATA"
fi
exec postgres -c shared_preload_libraries=pg_stat_statements
