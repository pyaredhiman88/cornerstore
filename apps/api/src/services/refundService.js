import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { stripe } from "../lib/stripe.js";
import { audit } from "../lib/audit.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";
import { announceStock } from "../lib/stockEvents.js";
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
export async function createRefund(orderId, request, byUserId) {
    const refund = await prisma.$transaction(tx => writeRefund(tx, orderId, request, byUserId));
    return sendRefund(refund);
}

// The row itself, inside the caller's transaction: cancelling a paid order writes it together with the cancel
export async function writeRefund(tx, orderId, { amount, reason, items = [], restock = false, key }, byUserId) {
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
}

// Step two, outside our database: ask Stripe, with the same key, so it never makes two refunds from one request
export async function sendRefund(refund) {
    if (refund.stripeRefundId) return refund;
    if (refund.status === "failed")
        throw new HttpError("That refund was refused. Start a new one.", 409, "REFUND_FAILED");
    const { id, orderId } = refund;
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
        return await prisma.refund.update({ where: { id }, data: { stripeRefundId: r.id } });
    } catch (err) {
        if (!isRefusal(err)) {
            // no clear answer: the money may be on its way. The row stays pending, so nobody can promise it twice,
            // and retryRefunds asks again with the same key
            logger.warn({ orderId, refund: id, message: err.message }, "no clear answer about a refund: will ask again");
            throw new HttpError(
                "The payment provider didn't answer. The refund is saved, and we'll keep trying: don't make a second one.",
                502,
                "REFUND_UNCONFIRMED"
            );
        }
        logger.warn({ orderId, refund: id, message: err.message }, "refund refused by Stripe");
        // only while it's still ours to fail: the webhook may have settled it in the meantime
        await prisma.refund.updateMany({ where: { id, status: "pending", stripeRefundId: null }, data: { status: "failed" } });
        throw new HttpError(`The payment provider refused the refund: ${err.message}`, 502, "REFUND_FAILED");
    }
}

// A clear no: Stripe read the request and refused it, or we never had a payment to refund. A timeout, a lost connection,
// a 5xx, a busy or locked-out account (401, 403, 409, 429) says nothing about this refund.
function isRefusal(err) {
    if (err instanceof HttpError) return true;
    return [400, 402, 404].includes(err.statusCode);
}

// Refunds written down that Stripe hasn't confirmed receiving: a crash or a timeout. Asked again, with the same key.
// Stripe remembers a key for at least 24 hours, so past 23 a person looks in Stripe's dashboard first.
export async function retryRefunds() {
    const now = Date.now(), minute = 60 * 1000;
    const waiting = await prisma.refund.findMany({
        where: { status: "pending", stripeRefundId: null, createdAt: { lt: new Date(now - minute) } },
        orderBy: { id: "asc" }, take: 100
    });
    let sent = 0;
    for (const refund of waiting) {
        if (now - refund.createdAt.getTime() > 23 * 60 * minute) {
            logger.error({ refund: refund.id, orderId: refund.orderId }, "refund unconfirmed for a day: check it in Stripe");
            continue;
        }
        // one refund that can't be sent doesn't stop the rest; sendRefund has logged why
        await sendRefund(refund).then(() => sent++, () => {});
    }
    return { waiting: waiting.length, sent };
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
        // settled already, a repeat: but the steps after may have been cut short, and each checks itself
        if (refund.status === "succeeded") {
            // rare: the customer's bank sent the money back. A person has to sort it out with the customer
            if (r.status === "failed") logger.error({ refund: refund.id, stripe: r.id }, "a finished refund came back: check it in Stripe");
            return refund;
        }
        // Stripe's own "failed" is final. One we marked ourselves has no Stripe id, and Stripe knows better
        if (refund.status === "failed" && refund.stripeRefundId) return null;
        if (refund.status === "failed" && r.status === "succeeded")
            logger.warn({ refund: refund.id }, "a refund we thought had failed went through");
        if (r.status === "failed" || r.status === "canceled") {
            await tx.refund.update({ where: { id: refund.id }, data: { status: "failed", stripeRefundId: r.id } });
            return null;
        }
        if (r.status !== "succeeded") return null; // still on its way
        // guarded: two messages about one refund can arrive together, and only one may count the money
        const { count } = await tx.refund.updateMany({
            where: { id: refund.id, status: refund.status },
            data: { status: "succeeded", stripeRefundId: r.id }
        });
        if (count === 0) return null;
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
    if (!done) return null;
    publish("order.refund", { orderId: done.orderId });
    // the shelf changed: the cached pages and the screens watching them must hear it
    if (done.restock) await announceStock(done.items.map(i => i.productId));
    await reverseTax(done);
    await issueCreditNote(done);
    await notifyOnce(done);
    return done;
}

// One email per refund, however often Stripe repeats itself. Marked after it's handed over: after a crash in between,
// a second email is better than none.
async function notifyOnce({ id }) {
    const refund = await prisma.refund.findUnique({ where: { id } });
    if (refund.noticeAt) return;
    await enqueueRefundNotice(id);
    await prisma.refund.update({ where: { id }, data: { noticeAt: new Date() } });
}

// Money given back means tax given back: tell the tax service, or its report says we owe tax on a sale we undid
async function reverseTax(refund) {
    const order = await prisma.order.findUnique({ where: { id: refund.orderId } });
    if (!order.taxTransactionId || refund.taxCents === 0 || refund.taxReversedAt) return;
    try {
        await stripe.tax.transactions.createReversal(
            {
                mode: "partial",
                original_transaction: order.taxTransactionId,
                reference: `refund-${refund.id}`,
                flat_amount: -refund.amountCents
            },
            { idempotencyKey: `tax-reversal-${refund.id}` }
        );
        await prisma.refund.update({ where: { id: refund.id }, data: { taxReversedAt: new Date() } });
    } catch (err) {
        logger.error({ refund: refund.id, message: err.message }, "tax reversal not recorded");
    }
}
