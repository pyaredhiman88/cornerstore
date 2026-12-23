import { prisma } from "../db.js";
import { changeOrderStatus } from "../lib/orderStatus.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";
import { settleRefund } from "./refundService.js";
import { stripe } from "../lib/stripe.js";
import { issueInvoice } from "./invoiceService.js";
import { enqueueOrderConfirmation } from "../queues/email.js";
import { enqueueStripeEvent } from "../queues/payments.js";
import { recordSale } from "./eventService.js";
import { publishEvent } from "../events/publishEvent.js";

const REFUND_EVENTS = ["refund.created", "refund.updated", "refund.failed"];

// The webhook's whole job now: keep the event, put it on the queue, answer. Stripe waits for a fast answer, not for our work.
// Called only for events whose signature checked out.
export async function receiveStripeEvent(event) {
    try {
        await prisma.webhookEvent.create({ data: { id: event.id, type: event.type, payload: event } });
    } catch (err) {
        // Stripe sent it again (it does): stored already, and its job too
        if (err.code === "P2002") return logger.info({ event: event.id }, "webhook repeat: already stored");
        throw err;
    }
    try {
        await enqueueStripeEvent(event.id);
    } catch (err) {
        // the event is safe in our table: answer Stripe anyway, and the "requeue stuck events" job will pick it up
        logger.error({ event: event.id, message: err.message }, "stored, but not queued");
    }
}

// The job: the event from our own table, done once. Every step below is safe to run again, because a job can be retried
// halfway through; processedAt is written last, only when everything is done.
export async function processStripeEvent(eventId) {
    const stored = await prisma.webhookEvent.findUnique({ where: { id: eventId } });
    if (!stored || stored.processedAt) return;
    await handleStripeEvent(stored.payload);
    await prisma.webhookEvent.update({ where: { id: eventId }, data: { processedAt: new Date() } });
}

// The stored events no job finished: Redis lost the job, or the worker gave up. Queued again by a scheduled job.
export async function requeueStuckEvents() {
    const stuck = await prisma.webhookEvent.findMany({
        where: { processedAt: null, receivedAt: { lt: new Date(Date.now() - 5 * 60 * 1000) } }, select: { id: true }, take: 100
    });
    for (const e of stuck) await enqueueStripeEvent(e.id, { again: true });
    return { requeued: stuck.length };
}

async function handleStripeEvent(event) {
    // a refund's news: settleRefund only acts once, so a repeat changes nothing
    if (REFUND_EVENTS.includes(event.type)) return settleRefund(event.data.object);
    if (event.type !== "checkout.session.completed") return;
    const session = event.data.object;
    const orderId = Number(session.metadata?.orderId);
    const paid = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
        const payment = await tx.payment.findUnique({ where: { providerId: session.id } });
        if (!order || !payment) return logger.error({ orderId, session: session.id }, "webhook for an unknown order");
        // the facts must match our own order before anything is marked paid
        if (session.payment_status !== "paid" || session.amount_total !== order.totalCents || session.currency !== "usd") {
            return logger.error({ orderId, amount: session.amount_total, total: order.totalCents }, "webhook doesn't match the order");
        }
        // paid already: by an earlier try of this same job. Carry on with the steps after, each of which checks itself
        if (order.status === "paid") return order;
        await changeOrderStatus(tx, order, "paid");
        // keep the payment's own id too: a refund has to point at it
        await tx.payment.update({
            where: { id: payment.id }, data: { status: "succeeded", paymentIntentId: session.payment_intent }
        });
        logger.info({ orderId, event: event.id }, "order marked paid");
        return order;
    });
    if (!paid) return;
    publish("order.status", { orderId, status: "paid" });
    await recordTax(orderId);
    // paid: now, and only now, the invoice gets its number and its file
    await issueInvoice(orderId);
    await enqueueOrderConfirmation(orderId);
    // the number that matters most, counted by the server: browsers close early, block things, and can be made to lie
    await recordSale(orderId);
    await publishEvent("order.paid", { orderId, userId: paid.userId, totalCents: paid.totalCents,
        lines: paid.items.map(i => ({ productId: i.productId, quantity: i.quantity, unitPriceCents: i.unitPriceCents })) })
        .catch(err => logger.error({ err: err.message, orderId }, "order.paid not sent"));
}

// The sale really happened: tell the tax service, so its report counts the tax we collected. Our own copy stays as it is.
async function recordTax(orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order.taxCalculationId || order.taxTransactionId) return;
    try {
        const t = await stripe.tax.transactions.createFromCalculation({
            calculation: order.taxCalculationId, reference: `order-${orderId}`
        });
        await prisma.order.update({ where: { id: orderId }, data: { taxTransactionId: t.id } });
    } catch (err) {
        // the order is paid either way; this is for the report, so log it loudly and fix it by hand
        logger.error({ orderId, message: err.message }, "tax transaction not recorded");
    }
}
