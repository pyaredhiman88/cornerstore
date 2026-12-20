import { setTimeout } from "node:timers/promises";
import { createClient } from "redis";
import { config } from "../config.js";
import { logger } from "../logger.js";

// A connection that fails fast. When Redis is away, an answer now ("no") is worth more than an answer later:
// nothing waits in a queue for it to come back, and no command waits longer than 50 ms.
async function connect(name, url) {
    if (!url) return null;
    const client = createClient({
        url,
        disableOfflineQueue: true,
        commandOptions: { timeout: 50, rejectInFlight: true },
        socket: { reconnectStrategy: tries => Math.min(tries * 200, 3000) }
    });
    // without this listener, a lost connection would stop the whole process
    client.on("error", err => logger.warn({ redis: name, err: err.message }, "redis unavailable"));
    // one second to say hello. If nobody answers, start without it: it keeps trying in the background
    await Promise.race([client.connect().catch(() => {}), setTimeout(1000)]);
    return client;
}

// Copies of answers we can always work out again. No address in .env: no cache, and the store still works
export const cacheRedis = await connect("cache", config.REDIS_CACHE_URL);
// What all our copies must agree on. A second Redis, saved to disk, that never throws a key away early
export const stateRedis = await connect("state", config.REDIS_STATE_URL);
