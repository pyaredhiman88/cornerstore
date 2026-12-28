import { prisma } from "../db.js";
import { config } from "../config.js";
import { stripe } from "../lib/stripe.js";
import { HttpError } from "../lib/HttpError.js";

// What we send Stripe for an order: its lines, shipping if any, and the amount off, which Stripe takes as a
// coupon because a line can't be negative. Names, prices and quantities from the order's own copies: never the
// cart, the products table, or the request.
export function paymentLines(order) {
    const lineItems = order.items.map(i => ({
        quantity: i.quantity,
        price_data: { currency: "usd", unit_amount: i.unitPriceCents, product_data: { name: i.productName } }
    }));
    const subtotal = order.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
    const discountCents = order.discountCents ?? 0;
    // shipping is judged on the subtotal before the discount, so it's what's left once the discount is put back
    const tax = order.taxCents ?? 0;
    const shipping = order.totalCents - subtotal + discountCents - tax;
    if (shipping > 0) {
        lineItems.push({ quantity: 1, price_data: { currency: "usd", unit_amount: shipping, product_data: { name: "Shipping" } } });
    }
    // the tax we were told when the order was placed: its own line, never worked out again
    if (tax > 0) {
        lineItems.push({ quantity: 1, price_data: { currency: "usd", unit_amount: tax, product_data: { name: "Tax" } } });
    }
    // a check that costs nothing: what we send Stripe must add up to the order's total
    const sent = lineItems.reduce((sum, l) => sum + l.price_data.unit_amount * l.quantity, 0) - discountCents;
    if (sent !== order.totalCents) throw new Error(`Payment lines (${sent}) don't match order ${order.id} (${order.totalCents})`);
    return { lineItems, discountCents };
}

export async function startPayment(userId, orderId, mobile = false) {
    const order = await prisma.order.findFirst({ where: { id: orderId, userId }, include: { items: true } });
    if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    if (order.status !== "pending") {
        throw new HttpError(`This order is ${order.status}, so it can't be paid`, 409, "NOT_PAYABLE");
    }
    // the seed's demo orders from Section 12 have no stored total
    if (order.totalCents === null) throw new HttpError("This order can't be paid online", 409, "NOT_PAYABLE");
    const { lineItems, discountCents } = paymentLines(order);
    // a one-off coupon for this order's exact amount off, so Stripe's page shows the discount as its own line
    const discounts = discountCents > 0
        ? [{ coupon: (await stripe.coupons.create({
            amount_off: discountCents, currency: "usd", duration: "once",
            name: `${order.discountCode} (${order.discountPercent}% off)`
        })).id }]
        : undefined;

    // after paying, back to the website, or for the phone app, a cornerstore:// link that reopens it
    const back = mobile ? "cornerstore://app" : config.CORS_ORIGIN;
    const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: lineItems,
        discounts,
        allowed_payment_method_types: ["card"],
        adaptive_pricing: { enabled: false },
        success_url: `${back}/orders/${order.id}/confirmation`,
        cancel_url: `${back}/orders/${order.id}/confirmation?cancelled=1`,
        metadata: { orderId: String(order.id) },
        // the payment page closes by itself after 30 minutes, Stripe's shortest: an old page can't take money later
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60
    });
    await prisma.payment.create({
        data: { orderId: order.id, providerId: session.id, amountCents: order.totalCents, currency: "usd" }
    });
    return { url: session.url };
}

// Before an unpaid order is cancelled: close every payment page still open for it.
// false if the customer finished paying after all: then the order is left alone, and the webhook marks it paid.
export async function closeCheckout(orderId) {
    const payments = await prisma.payment.findMany({ where: { orderId, status: "pending" } });
    for (const p of payments) {
        const session = await stripe.checkout.sessions.retrieve(p.providerId);
        if (session.status === "complete") return false;
        if (session.status === "open") {
            const closed = await stripe.checkout.sessions.expire(p.providerId).catch(() => null);
            // it may have completed in the moment between: ask again
            if (!closed && (await stripe.checkout.sessions.retrieve(p.providerId)).status === "complete") return false;
        }
    }
    return true;
}

// A person cancelling an unpaid order: its payment page is closed first, or they could still pay for what they cancelled
export async function closeBeforeCancel(orderId) {
    if (!(await closeCheckout(orderId))) {
        throw new HttpError("This order has just been paid, so it can't be cancelled here", 409, "NOT_CANCELLABLE");
    }
}
