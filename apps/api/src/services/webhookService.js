import { prisma } from "../db.js";
import { changeOrderStatus } from "../lib/orderStatus.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";

// Called only for events whose signature checked out
export async function handleStripeEvent(event) {
    if (event.type !== "checkout.session.completed") return;   // the one kind we act on
    if (await prisma.webhookEvent.findUnique({ where: { id: event.id } })) {
        logger.info({ event: event.id }, "webhook repeat: already handled");
        return;
    }
    const session = event.data.object;
    const orderId = Number(session.metadata?.orderId);
    const paid = await prisma.$transaction(async (tx) => {
        await tx.webhookEvent.create({ data: { id: event.id, type: event.type } });
        const order = await tx.order.findUnique({ where: { id: orderId } });
        const payment = await tx.payment.findUnique({ where: { providerId: session.id } });
        if (!order || !payment) return logger.error({ orderId, session: session.id }, "webhook for an unknown order");
        // the facts must match our own order before anything is marked paid
        if (session.payment_status !== "paid" || session.amount_total !== order.totalCents || session.currency !== "usd") {
            return logger.error({ orderId, amount: session.amount_total, total: order.totalCents }, "webhook doesn't match the order");
        }
        if (order.status === "paid") return logger.info({ orderId }, "order already paid");
        await changeOrderStatus(tx, order, "paid");
        await tx.payment.update({ where: { id: payment.id }, data: { status: "succeeded" } });
        logger.info({ orderId, event: event.id }, "order marked paid");
        return true;
    });
    if (paid) publish("order.status", { orderId, status: "paid" });
}
