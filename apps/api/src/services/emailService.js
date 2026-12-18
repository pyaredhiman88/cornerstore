import { prisma } from "../db.js";
import { config } from "../config.js";
import { sendEmail } from "../lib/mailer.js";
import { formatPrice } from "../lib/money.js";

// The emails a shop owes its customers: plain words, a real reply address, a subject that says what it is.
// A link to the order page, not an attachment: the invoice is there, and a lighter email is likelier to arrive.

export async function sendOrderConfirmation(orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { user: true, items: true } });
    const lines = order.items.map(
        i => `${i.quantity} × ${i.productName}  ${formatPrice(i.unitPriceCents * i.quantity)}`
    );
    return sendEmail({
        to: order.user.email,
        kind: "order_confirmation",
        userId: order.userId,
        orderId,
        subject: `Your Cornerstore order ${order.id}`,
        text: [
            `Hi ${order.user.name},`,
            "",
            `Thank you: we have your payment for order ${order.id}.`,
            "",
            ...lines,
            `Total paid: ${formatPrice(order.totalCents)}`,
            "",
            `Your order and its invoice: ${config.CORS_ORIGIN}/account/orders/${order.id}`,
            "",
            "Questions? Just reply to this email.",
            "Cornerstore"
        ].join("\n")
    });
}

export async function sendRefundNotice(refund) {
    const order = await prisma.order.findUnique({ where: { id: refund.orderId }, include: { user: true } });
    return sendEmail({
        to: order.user.email,
        kind: "refund",
        userId: order.userId,
        orderId: order.id,
        subject: `Your refund for Cornerstore order ${order.id}`,
        text: [
            `Hi ${order.user.name},`,
            "",
            `We've refunded ${formatPrice(refund.amountCents)} for order ${order.id}, to the card you paid with.`,
            "It can take a few days to show on your statement.",
            "",
            `Your order: ${config.CORS_ORIGIN}/account/orders/${order.id}`,
            "",
            "Cornerstore"
        ].join("\n")
    });
}

export async function sendResetLink(user, link) {
    return sendEmail({
        to: user.email,
        kind: "password_reset",
        userId: user.id,
        subject: "Reset your Cornerstore password",
        text: [
            `Hi ${user.name},`,
            "",
            "Someone asked to reset the password for your Cornerstore account.",
            "If it was you, open this link within 30 minutes:",
            link,
            "",
            "If it wasn't you, ignore this email: your password stays the same.",
            "",
            "Cornerstore"
        ].join("\n")
    });
}
