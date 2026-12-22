import crypto from "node:crypto";
import { prisma, prismaRead } from "../db.js";
import client from "prom-client";
import { logger } from "../logger.js";

// What the browser may report. "order_placed" isn't here: only the server records a sale, when the webhook confirms it.
export const BROWSER_KINDS = ["page_view", "product_view", "add_to_cart", "checkout_started"];

// A new secret every day, kept only in memory. Within a day, the same visitor gives the same value; after midnight
// yesterday's secret is gone, and nothing links today's visitors to yesterday's. We made following a person impossible.
let secret = { day: "", value: null };
function visitorOf(req) {
    const day = new Date().toISOString().slice(0, 10);
    if (secret.day !== day) secret = { day, value: crypto.randomBytes(32) };
    return crypto
        .createHmac("sha256", secret.value)
        .update(`${req.ip}|${req.get("User-Agent") ?? ""}`)
        .digest("hex")
        .slice(0, 16);
}

const deviceOf = req => (/Mobi|Android|iPhone/i.test(req.get("User-Agent") ?? "") ? "phone" : "desktop");
// only the other site's name, never its full address (which can hold search words or ids)
function sourceOf(referrer) {
    try {
        return referrer ? new URL(referrer).hostname : null;
    } catch {
        return null;
    }
}

export async function recordEvent(req, { kind, page, productId, referrer }) {
    await prisma.event.create({
        data: { kind, page, productId, device: deviceOf(req), source: sourceOf(referrer), visitor: visitorOf(req) }
    });
}

// From the server itself: the sale, when Stripe has said the money arrived
export async function recordSale(orderId) {
    // once per order, however often the job runs
    if (await prisma.event.findFirst({ where: { kind: "order_placed", page: `/orders/${orderId}`, device: "server" } })) return;
    await prisma.event
        .create({ data: { kind: "order_placed", page: `/orders/${orderId}`, device: "server" } })
        .catch(err => logger.warn({ err }, "event"));
}

// The funnel for the last N days: visitors, then each step
export async function funnel(days = 7) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [visitors] =
        await prismaRead.$queryRaw`SELECT COUNT(DISTINCT visitor)::int AS n FROM events
                               WHERE kind = 'page_view' AND at >= ${since}`;
    // every step in visitors too, like the first: a visitor who opens checkout twice is still one visitor
    const steps = await prismaRead.$queryRaw`SELECT kind, COUNT(DISTINCT visitor)::int AS visitors, COUNT(*)::int AS events
                                         FROM events WHERE at >= ${since} GROUP BY kind`;
    const count = (kind, what = "visitors") => steps.find(s => s.kind === kind)?.[what] ?? 0;
    return [
        { step: "Visited", count: visitors.n },
        { step: "Added to cart", count: count("add_to_cart") },
        { step: "Started checkout", count: count("checkout_started") },
        { step: "Bought", count: count("order_placed", "events") } // sales come from the server: one event per order
    ];
}

// Lots of interest, few sales: the products viewed the most and added to a cart the least
export async function lookedNotBought(days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return prismaRead.$queryRaw`
        SELECT p.id, p.name,
               COUNT(*) FILTER (WHERE e.kind = 'product_view')::int AS views,
               COUNT(*) FILTER (WHERE e.kind = 'add_to_cart')::int AS adds
        FROM events e JOIN products p ON p.id = e.product_id
        WHERE e.at >= ${since}
        GROUP BY p.id, p.name
        HAVING COUNT(*) FILTER (WHERE e.kind = 'product_view') > 0
        ORDER BY views DESC, adds ASC
        LIMIT 10`;
}

// Housekeeping, now that events is split into one partition per day (UTC). Once a day is 90 days old, its events become
// daily totals and the whole day is dropped: one quick DROP TABLE instead of deleting rows one by one.
const DAY = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 90;
const AHEAD_DAYS = 30;   // if this job stops, a month of warning before events have nowhere to go

const dayName = d => `events_${d.toISOString().slice(0, 10).replaceAll("-", "_")}`;
const dayOf = name => new Date(`${name.slice(7).replaceAll("_", "-")}T00:00:00Z`);
const startOfToday = () => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");

// How far ahead the day partitions reach, and how many events found none. Asked of the database itself
export async function partitionHealth() {
    const [{ furthest, stray }] = await prisma.$queryRaw`
        SELECT (SELECT max(c.relname) FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
                WHERE i.inhparent = 'events'::regclass AND c.relname <> 'events_default') AS furthest,
               (SELECT COUNT(*)::int FROM events_default) AS stray`;
    return { ahead: furthest ? Math.round((dayOf(furthest) - startOfToday()) / DAY) : 0, stray };
}

// Read when Prometheus asks, by every process that reports metrics. They used to be set only by the roll-up, in the
// worker: every API copy then reported 0 days ahead, and the alarm on the lowest value fired for nothing (26.13).
new client.Gauge({
    name: "event_partition_days_ahead", help: "How many days ahead the furthest events partition reaches",
    async collect() { this.set((await partitionHealth().catch(() => ({ ahead: NaN }))).ahead); }
});
new client.Gauge({
    name: "events_in_default_partition", help: "Events that found no day partition: should be 0",
    async collect() { this.set((await partitionHealth().catch(() => ({ stray: NaN }))).stray); }
});

export async function rollUpEvents() {
    const today = startOfToday();
    const cutoff = new Date(Date.now() - KEEP_DAYS * DAY);
    const days = (await prisma.$queryRaw`
        SELECT c.relname AS name FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
        WHERE i.inhparent = 'events'::regclass AND c.relname <> 'events_default' ORDER BY 1`).map(r => r.name);

    // 1. Days that are over 90 days old: totals in, partition out, both or neither
    for (const name of days.filter(n => dayOf(n).getTime() + DAY <= cutoff.getTime())) {
        await prisma.$transaction([
            prisma.$executeRawUnsafe(`
                INSERT INTO event_days (day, kind, product_id, count)
                SELECT at::date, kind, COALESCE(product_id, 0), COUNT(*) FROM "${name}" GROUP BY 1, 2, 3
                ON CONFLICT (day, kind, product_id) DO UPDATE SET count = event_days.count + EXCLUDED.count`),
            prisma.$executeRawUnsafe(`DROP TABLE "${name}"`)
        ]);
        logger.info({ partition: name }, "events day rolled up and dropped");
    }

    // 2. Anything that landed in the default partition is handled the old way
    await prisma.$transaction([
        prisma.$executeRaw`
            INSERT INTO event_days (day, kind, product_id, count)
            SELECT at::date, kind, COALESCE(product_id, 0), COUNT(*) FROM events_default WHERE at < ${cutoff} GROUP BY 1, 2, 3
            ON CONFLICT (day, kind, product_id) DO UPDATE SET count = event_days.count + EXCLUDED.count`,
        prisma.$executeRaw`DELETE FROM events_default WHERE at < ${cutoff}`
    ]);

    // 3. The days ahead. IF NOT EXISTS: run it as often as you like, it only makes what's missing
    for (let i = 0; i <= AHEAD_DAYS; i++) {
        const from = new Date(today.getTime() + i * DAY);
        const to = new Date(from.getTime() + DAY);
        await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "${dayName(from)}" PARTITION OF events
            FOR VALUES FROM ('${from.toISOString()}') TO ('${to.toISOString()}')`);
    }

    // 4. What the alarms watch
    return partitionHealth();
}
