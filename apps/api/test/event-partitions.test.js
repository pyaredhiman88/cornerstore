import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { rollUpEvents } from "../src/services/eventService.js";
import { resetDatabase } from "./helpers.js";

const DAY = 24 * 60 * 60 * 1000;
const midnight = daysAgo => new Date(new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10) + "T00:00:00Z");
const partitions = async () => (await prisma.$queryRaw`
    SELECT c.relname AS name FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
    WHERE i.inhparent = 'events'::regclass ORDER BY 1`).map(r => r.name);
const nameOf = d => `events_${d.toISOString().slice(0, 10).replaceAll("-", "_")}`;

describe("the events table, one partition per day", () => {
    beforeEach(resetDatabase);

    it("turns a day over 90 days old into totals, and drops the whole day", async () => {
        const old = midnight(95);
        await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "${nameOf(old)}" PARTITION OF events
            FOR VALUES FROM ('${old.toISOString()}') TO ('${new Date(old.getTime() + DAY).toISOString()}')`);
        const at = new Date(old.getTime() + 3600 * 1000);
        await prisma.event.createMany({ data: [
            { kind: "page_view", device: "phone", at }, { kind: "page_view", device: "desktop", at },
            { kind: "product_view", productId: 7, device: "phone", at }
        ] });
        // and one from today, which stays
        await prisma.event.create({ data: { kind: "page_view", device: "phone" } });

        await rollUpEvents();

        expect(await partitions()).not.toContain(nameOf(old));
        const totals = await prisma.eventDay.findMany({ orderBy: { kind: "asc" } });
        expect(totals.map(t => [t.kind, t.productId, t.count])).toEqual([["page_view", 0, 2], ["product_view", 7, 1]]);
        expect(await prisma.event.count()).toBe(1);
    });

    it("keeps thirty days of partitions ready ahead, and the net under them empty", async () => {
        const result = await rollUpEvents();
        expect(result).toEqual({ ahead: 30, stray: 0 });
        expect(await partitions()).toContain(nameOf(midnight(-30)));
        // twice is the same as once
        expect(await rollUpEvents()).toEqual({ ahead: 30, stray: 0 });
    });

    it("never loses an event that has no day to go to", async () => {
        const far = new Date(Date.now() + 400 * DAY);
        await prisma.event.create({ data: { kind: "page_view", device: "phone", at: far } });
        const [{ where }] = await prisma.$queryRaw`SELECT tableoid::regclass::text AS where FROM events WHERE at = ${far}`;
        expect(where).toBe("events_default");
        expect((await rollUpEvents()).stray).toBe(1);
    });
});

describe("partition gauges", () => {
    beforeEach(async () => {
        await resetDatabase();
        await prisma.$executeRawUnsafe("DELETE FROM events_default");
    });
    it("are read from the database by any process, not only the one that ran the roll-up", async () => {
        const { register } = await import("prom-client");
        await rollUpEvents();
        const text = await register.metrics();
        expect(text).toMatch(/^event_partition_days_ahead 30$/m);
        expect(text).toMatch(/^events_in_default_partition 0$/m);
    });
});
