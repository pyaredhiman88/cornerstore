# Drill: the read replica stopped applying changes for 90 seconds

**Date:** 22 December 2026, practice stack (Docker Compose, laptop), about 370 simulated requests a second.
**Customers affected:** none that we can see. **Trigger:** a planned drill.

## What happened

We paused log replay on the replica to see how the store copes. The replica stayed up and connected, but stopped applying
the primary's changes. Once it was more than five seconds behind, the API sent its reads to the primary, as designed
(`apps/api/src/lib/replica.js`). When we resumed replay, the replica caught up within seconds and the reads went back.

## Timeline (UTC)

The pause and resume times are from the person running the drill. The rest are from metrics sampled every 5 s, so they can
be a few seconds late.

| Time | |
|---|---|
| 18:50:38 | Replay paused. |
| by 18:50:50 | Lag passes 5 s. The API copies start sending catalogue and review reads to the primary. |
| 18:51:10 | Primary at its busiest: about 0.085, against 0.05 normally. |
| 18:52:08 | Replay resumed. Highest lag recorded: 88 s, with 4-5 MB of log waiting. |
| by 18:52:15 | Replica caught up. No more reads redirected. |

## Customer impact

- No server errors, and P95 stayed at about 5 ms. The primary had plenty of room for the extra reads, 9,393 in all.
- For a few seconds, before the five-second limit was reached, a catalogue or review read could have been out of date. We
  have no sign that one was, but we don't measure it.

## Cause

Replay was paused on purpose at 18:50:38 and resumed at 18:52:08. Nothing was wrong with the replica, the primary or the
connection between them.

## How it was confirmed

The person who ran the drill confirmed the pause and gave the times. The metrics agree:

- **Replay stopped, it wasn't slow:** lag grew by one second every second, then cleared almost at once after the resume.
- **Not the connection:** the primary showed the same replication connection, `streaming`, throughout.
- **Not a crash:** the replica answered its metrics checks the whole time.
- **Not load:** the replica was nearly idle (about 0.01 busy), and traffic didn't change.

## What we'd change

None of this is done yet.

- **A bug we found on the way:** if the replica disconnects but still answers queries, `measureLag` returns early and keeps
  the last lag it saw, usually 0. Reads would keep going to a replica that is falling behind, and the alarm would stay
  quiet. No connected replica should count as "behind". Found by reading the code, not reproduced; a good next drill.
- **Runbook:** in `docs/runbooks.md#replica`, add `select pg_get_wal_replay_pause_state()`, and `select pg_wal_replay_resume()`
  if it's paused for no known reason. Today's steps show that replay has stopped, not that it's paused.
- **Logs:** keep the database logs outside the containers. The replica's container was recreated the next day and its log
  went with it, so the metrics alone couldn't tell us why replay had stopped.
- **Drills:** write down the start, the end and the commands as we go.

The alarm didn't fire, and that's fine: it's a ticket for more than 30 s of lag lasting 10 minutes, and customers were
protected without anyone acting.
