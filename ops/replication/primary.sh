#!/bin/sh
# Runs once, when the primary's data folder is first made: a user that may copy the log, and the door it may use.
# For a database made before this file existed: docker compose -f compose.scale.yaml exec db sh /docker-entrypoint-initdb.d/replication.sh
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'replicator') THEN CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'practice'; END IF;
END \$\$;"
grep -q "replication replicator" "$PGDATA/pg_hba.conf" || echo "host replication replicator all scram-sha-256" >> "$PGDATA/pg_hba.conf"
psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT pg_reload_conf();" > /dev/null
