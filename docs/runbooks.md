# Runbooks

One short section per alarm: what it means, what to check first, what to do. Commands are for the scaled setup
(`compose.scale.yaml`); add `-f compose.scale.yaml` where your server needs it. Each alarm in
`ops/grafana/provisioning/alerting/rules.yaml` links here. If a step was wrong or missing at 3 a.m., fix it here the next morning.

## error-budget

**Means:** more requests are failing (5xx) than our target allows (99.9 % succeed over 30 days). The fast alarm is a page:
at this rate the month's budget is gone in about two days.

1. Grafana, "Cornerstore" dashboard: which routes are failing? All of them, or only checkout?
2. Was there a deploy in the last hour? (`git log -3 --format='%h %cr %s' origin/main`, or the Actions tab.) If yes, roll back
   first and investigate after: on the server, `sh ops/rollback.sh`.
3. Only checkout failing? Is Stripe having trouble? https://status.stripe.com
4. Everything failing? Can the API reach its database? `docker compose exec db pg_isready -U cornerstore`, then PgBouncer:
   `docker compose ps pgbouncer`.
5. Jaeger: search the failing route with "error=true" and open one trace. The red span is where it broke.
6. Write down what you did and when, as you go: it's the start of the write-up (`docs/incidents/`).

## slow

**Means:** more than 5 % of requests took longer than half a second over the last hour. A ticket: look in working hours.

1. Grafana: P95 by route. One route, or all?
2. Jaeger: that route, minimum duration 500 ms. Open the slowest trace: the longest bar is the cause.
3. All routes slow: database busy (dashboard: connections, slow queries), or not enough API copies (CPU near the limit)?

## queue

**Means:** a job has waited more than ten minutes. Emails, payments or search updates aren't happening. A page.

1. Is any worker running? `docker compose ps worker`. Start it: `docker compose up -d worker`.
2. Running but not taking jobs? Its log: `docker compose logs --tail 50 worker`. Can it reach Redis (state)?
3. The board at `/api/v1/admin/queues`: which queue, and are jobs failing over and over?

## replica

**Means:** the replica is more than 30 s behind. Customers are fine (reads go to the primary when it's behind), but the
primary carries everything. A ticket.

1. Is it replaying at all? `docker compose exec db-replica psql -U cornerstore -c "select pg_is_in_recovery(), pg_last_wal_replay_lsn()"` twice, a minute apart.
2. Primary very busy, or the replica's disk full? Dashboard and `df -h` on its machine.

## events

**Means:** fewer than seven days of event partitions are ready, or events are landing in the default partition. A ticket.

1. Did the roll-up run? It runs at a quarter past every hour: board, maintenance queue, "roll up events".
2. Run it once by hand: it creates the missing days. Then move stray rows (see docs/decisions.md, "The events table is split into one partition per day").

## search

**Means:** OpenSearch isn't answering, so searches are done by the database (slower, no typo help). A ticket.

1. `docker compose ps opensearch`, and its log. Out of memory is the usual one.
2. Once it's back, rebuild the index if products changed meanwhile: `npm run search:reindex`.
