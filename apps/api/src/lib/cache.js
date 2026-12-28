import client from "prom-client";
import { cacheRedis as redis } from "./redis.js";
import { logger } from "../logger.js";
import { markChanged } from "./replica.js";
import { queueIndex } from "../search/indexProduct.js";

const lookups = new client.Counter({
    name: "cache_lookups_total", help: "Questions asked of the cache", labelNames: ["result"]
});

// Change this when the shape of a cached answer changes: the old copies are never asked for again
const SHAPE = "v2";   // v2: search answers carry facet counts

// Look in the cache first. Not there: work it out, and leave a copy for whoever asks next.
export async function cached(key, seconds, load) {
    const name = `${SHAPE}:${key}`;
    const copy = await read(name);
    if (copy) {
        lookups.inc({ result: "hit" });
        return JSON.parse(copy);
    }
    lookups.inc({ result: "miss" });
    return once(name, async () => {
        const answer = await load();
        await write(name, seconds, answer);
        return answer;
    });
}

// One product sits in many lists, and nobody can name them all. So every list carries the catalogue's version in its key:
// when a product changes the number goes up, and every old list is forgotten at once. They run out by themselves.
const VERSION = `${SHAPE}:catalogue-version`;

export async function cachedList(key, seconds, load) {
    const version = (await read(VERSION)) ?? "0";
    return cached(`lists-${version}:${key}`, seconds, load);
}

// Call this after the database has committed, never before: a customer reading in between would put the old price back.
// lists: false when nothing a list shows has changed: in a sale, every order would empty the whole cache.
export async function forgetProduct(id, { lists = true } = {}) {
    // and for a few seconds, read it from the primary: a replica a moment behind would put the old price straight back
    await markChanged(`product:${id}`, ...(lists ? ["catalogue"] : []));
    // and when anything a list shows has changed, the search engine's copy needs updating too
    if (lists) await queueIndex(id);
    if (!redis) return;
    try {
        await redis.del(`${SHAPE}:product:${id}`);
        if (lists) await redis.incr(VERSION);
    } catch (err) {
        // the old copies run out within a minute anyway, but somebody should know
        logger.error({ id, err: err.message }, "cache not cleared: old prices for up to a minute");
    }
}

// Every cached list forgotten at once, product pages kept. The search job calls it once its change can be found: a search
// made in the moment between the change and that would have cached the search engine's older answer for a minute.
export async function forgetLists() {
    if (!redis) return;
    try {
        await redis.incr(VERSION);
    } catch (err) {
        logger.error({ err: err.message }, "lists not cleared: old search answers for up to a minute");
    }
}

// A popular copy runs out and a hundred requests miss together: the first one asks the database, the rest wait for it
const loading = new Map();
function once(name, work) {
    if (!loading.has(name)) loading.set(name, work().finally(() => loading.delete(name)));
    return loading.get(name);
}

// A cache that's away costs speed, never an error: both of these log, and carry on
async function read(name) {
    if (!redis) return null;
    try {
        return await redis.get(name);
    } catch (err) {
        lookups.inc({ result: "unavailable" });
        logger.warn({ err: err.message }, "cache read failed");
        return null;
    }
}

async function write(name, seconds, answer) {
    if (!redis) return;
    // a little earlier or later each time, so copies made together don't all run out together
    const life = Math.round(seconds * (0.9 + Math.random() * 0.2));
    try {
        await redis.set(name, JSON.stringify(answer), { EX: life });
    } catch (err) {
        logger.warn({ err: err.message }, "cache write failed");
    }
}

// The same question always makes the same key: every field the answer depends on, in order. URLSearchParams escapes the
// values, so a search for "lamp&page=2" can't pretend to be somebody else's question.
export function keyFrom(query) {
    const fields = new URLSearchParams(Object.entries(query).filter(([, value]) => value != null));
    fields.sort();
    return fields.toString();
}
