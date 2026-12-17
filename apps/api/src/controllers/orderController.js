import { listMyOrders, getMyOrder, placeOrder, cancelOrder, exportMyOrdersCsv } from "../services/orderService.js";
import { startPayment } from "../services/paymentService.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import { prisma } from "../db.js";
import { events, eventsAfter } from "../lib/events.js";

export async function list(req, res) {
    res.json(await listMyOrders(req.user.id, req.valid));
}

// A download, not a page: the browser saves it as a file. private, no-store: it's one customer's history.
export async function exportCsv(req, res) {
    const csv = await exportMyOrdersCsv(req.user.id);
    res.set({
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="cornerstore-orders.csv"',
        "Cache-Control": "private, no-store"
    });
    res.send(csv);
}

export async function place(req, res) {
    res.status(201).json(await placeOrder(req.user.id, req.valid));
}

export async function pay(req, res) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    res.json(await startPayment(req.user.id, id.data, req.get("X-Client") === "mobile"));
}

export async function getOne(req, res) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    res.json(await getMyOrder(req.user.id, id.data));
}

export async function cancel(req, res) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    res.json(await cancelOrder(req.user.id, id.data));
}

// Server-sent events: one response that stays open, and a few lines written down it whenever this order changes
export async function streamEvents(req, res) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    await getMyOrder(req.user.id, id.data);   // only your own order: a 404 for anyone else's
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.flushHeaders();
    const send = event => {
        if (event.orderId === id.data) res.write(`id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`);
    };
    // back after a drop: the browser sends the last id it saw, and we replay what it missed, or tell it to reload
    const last = req.get("Last-Event-ID");
    if (last) {
        const missed = eventsAfter(Number(last));
        if (missed) missed.forEach(send);
        else res.write(`data: ${JSON.stringify({ type: "resync" })}\n\n`);
    }
    events.on("order.status", send);
    // a comment line every 20 seconds, so nothing in between closes a quiet line
    const heartbeat = setInterval(() => res.write(": still here\n\n"), 20_000);
    // the customer left: stop listening, or the list of listeners grows forever
    req.on("close", () => {
        events.off("order.status", send);
        clearInterval(heartbeat);
    });
}

// The invoice for one order: what was bought, what it cost, and where it went
export async function invoice(req, res) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    const order = await prisma.order.findUnique({ where: { id: id.data }, include: { items: true } });
    if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    res.json({ number: order.id, placedAt: order.createdAt, items: order.items, total: order.totalCents, shipTo: order.shipName });
}
