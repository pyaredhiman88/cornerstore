import { prisma } from "../db.js";
import { events } from "../lib/events.js";
import { messaging } from "../lib/push.js";
import { logger } from "../logger.js";

// A third listener on the noticeboard, beside the order page and the admin's socket: nothing in the order code changes
export function startNotifications() {
    events.on("order.status", event => {
        if (event.status !== "shipped") return;
        orderShipped(event.orderId).catch(err => logger.warn({ err, orderId: event.orderId }, "shipped notification failed"));
    });
    // a fourth: stock's back. The admin's save never waits for the messages; this runs after it, on its own
    events.on("stock.changed", event => {
        if (event.label === "Out of stock") return;
        backInStock(event.productId, event.label).catch(err => logger.warn({ err, productId: event.productId }, "back in stock failed"));
    });
}

// Everyone waiting who has a phone to tell. Each request is crossed off before its message goes, so a second restock,
// or two events close together, never sends it twice. Someone signed out on every phone keeps theirs for next time.
async function backInStock(productId, label) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    const waiting = await prisma.stockAlert.findMany({
        where: { productId, user: { deviceTokens: { some: {} } } }, orderBy: { createdAt: "asc" },
        include: { user: { include: { deviceTokens: true } } }
    });
    for (const { user } of waiting) {
        const { count } = await prisma.stockAlert.deleteMany({ where: { userId: user.id, productId } });
        if (count === 0) continue;   // someone else's run got there first
        // everyone hears at once, with how many there are ("Only 2 left"): fair, and honest about the odds
        await sendTo(user, "requests", { title: "Back in stock", body: `${product.name}: ${label.toLowerCase()}.` },
            // for the app: where a tap goes. A link, and the router does the rest
            { type: "stock.back", link: `/products/${product.slug}` });
    }
}

async function orderShipped(orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { user: { include: { deviceTokens: true } } } });
    // shown on a lock screen: no product names, no address
    await sendTo(order.user, "orders", { title: "Your order's on its way", body: `Order ${orderId} has shipped.` },
        // for the app, when the customer taps it
        { type: "order.status", orderId: String(orderId) });
}

// Each kind of message: the customer's switch for it, and the Android channel it goes in. "requests" has no switch:
// the customer asked for that one message, and cancelling the request is how they say no
const KINDS = { orders: "notifyOrderUpdates", offers: "notifyOffers", requests: null };

async function sendTo(user, kind, notification, data) {
    if (!messaging || (KINDS[kind] && !user[KINDS[kind]])) return;
    const fids = user.deviceTokens.map(d => d.token);
    if (fids.length === 0) return;

    const result = await messaging.sendEachForMulticast({ fids, notification, data, android: { notification: { channelId: kind } } });

    // a phone that deleted the app: forget its token, or the table fills with dead ones and every send gets slower
    const dead = fids.filter((f, i) => result.responses[i].error?.code === "messaging/installation-id-not-registered");
    if (dead.length) await prisma.deviceToken.deleteMany({ where: { token: { in: dead } } });
    logger.info({ userId: user.id, kind, sent: result.successCount, dead: dead.length }, "notification sent");
}
