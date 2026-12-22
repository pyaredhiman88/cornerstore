import crypto from "node:crypto";
import { prisma, prismaRead } from "../db.js";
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

// Housekeeping: events older than 90 days become daily totals, and the detail is deleted
export async function rollUpEvents() {
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    await prisma.$transaction([
        prisma.$executeRaw`
            INSERT INTO event_days (day, kind, product_id, count)
            SELECT at::date, kind, COALESCE(product_id, 0), COUNT(*) FROM events WHERE at < ${cutoff} GROUP BY 1, 2, 3
            ON CONFLICT (day, kind, product_id) DO UPDATE SET count = event_days.count + EXCLUDED.count`,
        prisma.$executeRaw`DELETE FROM events WHERE at < ${cutoff}`
    ]);
}
