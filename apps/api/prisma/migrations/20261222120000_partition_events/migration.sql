-- Partition the events table by day. Written by hand: the schema file has no way to say "partitioned".
-- PostgreSQL can't partition a table in place, so: build a new partitioned table, copy, and swap the names.
-- One transaction: from outside, either all of this happened or none of it did.
BEGIN;

-- Nobody writes an event while we copy: new ones wait here for the few seconds this takes, then go into the new table
LOCK TABLE events IN EXCLUSIVE MODE;

-- 1. The new table: the same columns, split by the time of the event. The key has to include the column we split by.
CREATE TABLE events_new (LIKE events INCLUDING DEFAULTS) PARTITION BY RANGE (at);
ALTER TABLE events_new ADD PRIMARY KEY (id, at);

-- 2. The partitions: one per day (UTC), from the oldest event to thirty days ahead. A job keeps making them from now on.
DO $$
DECLARE
    d date := COALESCE((SELECT min(at AT TIME ZONE 'UTC')::date FROM events), (now() AT TIME ZONE 'UTC')::date);
BEGIN
    WHILE d <= (now() AT TIME ZONE 'UTC')::date + 30 LOOP
        EXECUTE format('CREATE TABLE %I PARTITION OF events_new FOR VALUES FROM (%L) TO (%L)',
                       'events_' || to_char(d, 'YYYY_MM_DD'), d::timestamp AT TIME ZONE 'UTC', (d + 1)::timestamp AT TIME ZONE 'UTC');
        d := d + 1;
    END LOOP;
END $$;
-- and a net under it all: a row with no day to go to lands here instead of failing. It should stay empty; we watch it.
CREATE TABLE events_default PARTITION OF events_new DEFAULT;

-- 3. Copy every event across
INSERT INTO events_new SELECT * FROM events;

-- 4. The old table's names move aside, so the new one can have them
ALTER TABLE events RENAME CONSTRAINT events_pkey TO events_old_pkey;
ALTER INDEX events_kind_at_idx RENAME TO events_old_kind_at_idx;
CREATE INDEX events_kind_at_idx ON events_new (kind, at);

-- the counter that numbers events belongs to the old table: dropping that table later would drop the counter with it
ALTER SEQUENCE events_id_seq OWNED BY events_new.id;

-- 5. The swap. The old table stays, untouched, for a week; dropping it is a later, separate migration.
ALTER TABLE events RENAME TO events_old;
ALTER TABLE events_new RENAME TO events;
-- a renamed table keeps its key's old name: give it the name the schema file expects
ALTER TABLE events RENAME CONSTRAINT events_new_pkey TO events_pkey;

COMMIT;
