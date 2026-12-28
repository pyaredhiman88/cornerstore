import { afterAll, describe, expect, it } from "vitest";

// A real replica is hard to have in a test, so the test is about the rule. The "replica" is the test database through a second
// pool, and the marks live in the test Redis. Set before the app loads its settings.
process.env.READ_DATABASE_URL ??= process.env.DATABASE_URL;
if (process.env.REDIS_CACHE_URL) process.env.REDIS_STATE_URL ??= process.env.REDIS_CACHE_URL;
const { prisma, prismaRead, readPool } = await import("../src/db.js");
const { readerFor, markChanged } = await import("../src/lib/replica.js");
const { stateRedis } = await import("../src/lib/redis.js");

describe.skipIf(!process.env.REDIS_STATE_URL)("which database answers a read", () => {
    const id = 900000 + Math.floor(Math.random() * 1000);
    afterAll(async () => { await readPool.end(); });

    it("sends a read to the replica when nothing changed", async () => {
        expect(prismaRead).not.toBe(prisma);
        expect(await readerFor(`product:${id}`)).toBe(prismaRead);
    });

    it("sends a product that just changed to the primary, and only that product", async () => {
        await markChanged(`product:${id}`);
        expect(await readerFor(`product:${id}`)).toBe(prisma);
        expect(await readerFor(`product:${id + 1}`)).toBe(prismaRead);
    });

    it("goes back to the replica a few seconds later", async () => {
        await markChanged(`product:${id + 2}`);
        // ten seconds: longer than the lag rule takes to notice a stuck replica (28.13)
        expect(await stateRedis.ttl(`changed:product:${id + 2}`)).toBeLessThanOrEqual(10);
        await new Promise(r => setTimeout(r, 10200));
        expect(await readerFor(`product:${id + 2}`)).toBe(prismaRead);
    }, 15000);
});
