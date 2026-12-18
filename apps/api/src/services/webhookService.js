import { prisma } from "../db.js";
import { changeOrderStatus } from "../lib/orderStatus.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";
import { settleRefund } from "./refundService.js";

const REFUND_EVENTS = ["refund.created", "refund.updated", "refund.failed"];

// Called only for events whose signature checked out
export async function handleStripeEvent(event) {
    // a refund's news: settleRefund only acts once, so a repeat changes nothing
    if (REFUND_EVENTS.includes(event.type)) return settleRefund(event.data.object);
    if (event.type !== "checkout.session.completed") return;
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
        // keep the payment's own id too: a refund has to point at it
        await tx.payment.update({
            where: { id: payment.id }, data: { status: "succeeded", paymentIntentId: session.payment_intent }
        });
        logger.info({ orderId, event: event.id }, "order marked paid");
        return true;
    });
    if (paid) publish("order.status", { orderId, status: "paid" });
}
