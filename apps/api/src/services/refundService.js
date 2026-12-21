import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { stripe } from "../lib/stripe.js";
import { audit } from "../lib/audit.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";
import { issueCreditNote } from "./invoiceService.js";
import { enqueueRefundNotice } from "../queues/email.js";

// Money already promised back: refunds that succeeded, and those still on their way
const counted = { in: ["pending", "succeeded"] };

// What was paid, what's gone back, and what's left, from the database: never from the browser
export async function refundSummary(db, orderId) {
    const payment = await db.payment.findFirst({ where: { orderId, status: "succeeded" } });
    const paid = payment?.amountCents ?? 0;
    const { _sum } = await db.refund.aggregate({ where: { orderId, status: counted }, _sum: { amountCents: true } });
    const refunded = _sum.amountCents ?? 0;
    return { payment, paid, refunded, left: paid - refunded };
}

// Step one, in our database: check and write the row, with the order locked, so two admins can't both refund the same money
export async function createRefund(orderId, { amount, reason, items = [], restock = false, key }, byUserId) {
    const refund = await prisma.$transaction(async tx => {
        // the lock: a second refund for this order waits here until we've committed
        const [order] = await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
        if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
        // the same request again (a double click, a retry): the refund we already made, not a second one
        const again = await tx.refund.findUnique({ where: { idempotencyKey: key } });
        if (again) return again;
        const { payment, left } = await refundSummary(tx, orderId);
        if (!payment) throw new HttpError("This order hasn't been paid, so there's nothing to refund", 409, "NOT_PAID");
        if (amount > left)
            throw new HttpError(`Only $${(left / 100).toFixed(2)} can still be refunded`, 409, "REFUND_TOO_LARGE");
        // lines named must be on this order, in quantities it really had
        const lines = await tx.orderItem.findMany({ where: { orderId } });
        for (const i of items) {
            const line = lines.find(l => l.productId === i.productId);
            if (!line || i.quantity > line.quantity)
                throw new HttpError("That line isn't on this order", 422, "BAD_REFUND_LINE");
        }
        // the part of this money that was tax we collected: the lines' own tax, or a fair share of the order's
        const o = await tx.order.findUnique({ where: { id: orderId } });
        const taxCents = items.length
            ? items.reduce((sum, i) => {
                  const l = lines.find(l => l.productId === i.productId);
                  return sum + Math.round((l.taxCents * i.quantity) / l.quantity);
              }, 0)
            : Math.round((amount * o.taxCents) / o.totalCents);
        const row = await tx.refund.create({
            data: {
                orderId,
                amountCents: amount,
                reason,
                items,
                restock,
                taxCents: Math.min(taxCents, amount),
                idempotencyKey: key,
                createdBy: byUserId
            }
        });
        await audit(tx, byUserId, "refund.created", "order", orderId, null, {
            refundId: row.id,
            amount,
            reason,
            restock
        });
        return row;
    });
    if (refund.stripeRefundId) return refund;

    // Step two, outside our database: ask Stripe, with the same key, so it never makes two refunds from one request
    const { payment } = await refundSummary(prisma, orderId);
    try {
        const r = await stripe.refunds.create(
            {
                payment_intent: paymentIntentOf(payment),
                amount: refund.amountCents,
                metadata: { refundId: String(refund.id), orderId: String(orderId) }
            },
            { idempotencyKey: `refund-${refund.idempotencyKey}` }
        );
        // Stripe said yes. Not done yet: the webhook says when the money has really gone back.
        return prisma.refund.update({ where: { id: refund.id }, data: { stripeRefundId: r.id } });
    } catch (err) {
        logger.warn({ orderId, refund: refund.id, message: err.message }, "refund refused by Stripe");
        await prisma.refund.update({ where: { id: refund.id }, data: { status: "failed" } });
        throw new HttpError(`The payment provider refused the refund: ${err.message}`, 502, "REFUND_FAILED");
    }
}

// The payment Stripe took. Older rows (Section 12's seed) kept it in providerId; new ones get it from the webhook.
export function paymentIntentOf(payment) {
    if (payment.paymentIntentId) return payment.paymentIntentId;
    if (payment.providerId.startsWith("pi_")) return payment.providerId;
    throw new HttpError("We don't know this order's payment at Stripe yet", 409, "NO_PAYMENT_INTENT");
}

// Step three, from the webhook: Stripe's word on a refund. Only now does the money count as returned.
export async function settleRefund(r) {
    const done = await prisma.$transaction(async tx => {
        const refund = await tx.refund.findFirst({
            where: { OR: [{ stripeRefundId: r.id }, { id: Number(r.metadata?.refundId) || -1 }] }
        });
        if (!refund)
            return logger.info({ stripe: r.id }, "a refund we didn't start (the dashboard?): not ours to settle");
        if (refund.status === "succeeded" || refund.status === "failed") return null; // already settled: a repeat
        if (r.status === "failed" || r.status === "canceled") {
            await tx.refund.update({ where: { id: refund.id }, data: { status: "failed", stripeRefundId: r.id } });
            return null;
        }
        if (r.status !== "succeeded") return null; // still on its way
        await tx.refund.update({ where: { id: refund.id }, data: { status: "succeeded", stripeRefundId: r.id } });
        await tx.order.update({
            where: { id: refund.orderId },
            data: { refundedCents: { increment: refund.amountCents } }
        });
        // back on the shelf only if staff said so: a broken lamp isn't stock
        if (refund.restock)
            for (const i of refund.items) {
                await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
                await tx.stockMovement.create({
                    data: {
                        productId: i.productId,
                        change: i.quantity,
                        reason: "return",
                        orderId: refund.orderId,
                        byUserId: refund.createdBy
                    }
                });
            }
        return refund;
    });
    if (done) publish("order.refund", { orderId: done.orderId });
    if (done) await reverseTax(done);
    if (done) await issueCreditNote(done);
    if (done) await enqueueRefundNotice(done.id);
    return done;
}

// Money given back means tax given back: tell the tax service, or its report says we owe tax on a sale we undid
async function reverseTax(refund) {
    const order = await prisma.order.findUnique({ where: { id: refund.orderId } });
    if (!order.taxTransactionId || refund.taxCents === 0) return;
    try {
        await stripe.tax.transactions.createReversal({
            mode: "partial",
            original_transaction: order.taxTransactionId,
            reference: `refund-${refund.id}`,
            flat_amount: -refund.amountCents
        });
    } catch (err) {
        logger.error({ refund: refund.id, message: err.message }, "tax reversal not recorded");
    }
}
