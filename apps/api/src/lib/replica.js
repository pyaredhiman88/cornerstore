import client from "prom-client";
import { pool, readPool, prisma, prismaRead } from "../db.js";
import { stateRedis } from "./redis.js";
import { logger } from "../logger.js";
import { config } from "../config.js";

// Which database may answer a read. The replica, unless what's being read changed a moment ago (its copy may not have the
// change yet), or the replica has fallen too far behind. Slower beats wrong: when in doubt, the primary.
const MAX_LAG = 5;         // seconds behind: past this, nothing goes to the replica until it catches up
// Longer than MAX_LAG plus two lag samples (28.13): the lag is noted up to 2 s after a change and measured up to 2 s late.
// At 5 s, a change read at 5.2 s with the replica paused came from the replica, and the cache kept the old price a minute
const FRESH_SECONDS = 10;

const hasReplica = readPool !== pool;
const toPrimary = new client.Counter({
    name: "replica_reads_sent_to_primary_total", help: "Reads that could have gone to the replica, sent to the primary instead",
    labelNames: ["reason"]
});
const lagGauge = new client.Gauge({ name: "replica_lag_seconds", help: "How far the replica's replay is behind the primary" });

// After a change has committed: for the next few seconds, reads of these things go to the primary
export async function markChanged(...things) {
    if (!hasReplica || !stateRedis) return;
    try {
        const tx = stateRedis.multi();
        for (const thing of things) tx.set(`changed:${thing}`, "1", { EX: FRESH_SECONDS });
        await tx.exec();
    } catch (err) {
        logger.warn({ things, err: err.message }, "change not marked: the replica may answer with the old value for a moment");
    }
}

// The Prisma client for a read of these things: prismaRead normally, prisma when they changed just now or the replica lags
export async function readerFor(...things) {
    return (await usePrimary(things)) ? prisma : prismaRead;
}

// The same choice, for our own SQL
export async function poolFor(...things) {
    return (await usePrimary(things)) ? pool : readPool;
}

async function usePrimary(things) {
    if (!hasReplica) return true;
    if (lag > MAX_LAG) { toPrimary.inc({ reason: "lag" }); return true; }
    if (!stateRedis || !things.length) return false;
    try {
        const marks = await stateRedis.mGet(things.map(t => `changed:${t}`));
        if (marks.some(Boolean)) { toPrimary.inc({ reason: "changed" }); return true; }
        return false;
    } catch {
        // we can't tell whether it changed: ask the one that's always right
        toPrimary.inc({ reason: "unknown" });
        return true;
    }
}

// How far behind is the replica? pg_stat_replication's replay_lag column stands still while the replica applies nothing (a
// paused or stuck replica shows its last lag, a fraction of a millisecond), so we measure it ourselves, from the primary:
// every two seconds, note how far the primary has sent its log. The lag is the age of the oldest note the replica hasn't applied.
let lag = 0;
const notes = [];
async function measureLag() {
    try {
        const { rows } = await pool.query(`SELECT pg_wal_lsn_diff(sent_lsn, '0/0')::float AS sent,
            pg_wal_lsn_diff(replay_lsn, '0/0')::float AS applied FROM pg_stat_replication LIMIT 1`);
        if (!rows[0]) return;   // no replica connected: nothing to measure
        const now = Date.now();
        notes.push({ at: now, sent: rows[0].sent });
        while (notes.length > 60) notes.shift();
        const waiting = notes.find(n => n.sent > rows[0].applied);
        lag = waiting ? (now - waiting.at) / 1000 : 0;
        lagGauge.set(lag);
    } catch (err) {
        logger.warn({ err: err.message }, "replica lag unknown");
    }
}
if (hasReplica && config.NODE_ENV !== "test") setInterval(measureLag, 2000).unref();
