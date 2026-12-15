import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { NEXT, changeOrderStatus } from "../lib/orderStatus.js";
import { toPublicOrder } from "./orderService.js";
import { stripe } from "../lib/stripe.js";
import { logger } from "../logger.js";
import { publish } from "../lib/events.js";
import { announceStock } from "../lib/stockEvents.js";

// What staff may do: the order lifecycle, without "paid". Only a verified payment webhook marks an order paid.
export const allowedNext = status => (NEXT[status] ?? []).filter(s => s !== "paid");

export async function listAdminOrders({ filters, sort, page, limit, applied }) {
    const where = {};
    if (filters.status) where.status = filters.status;
    if (filters.q) {
        const id = Number(filters.q.replace("#", ""));
        where.OR = [{ user: { email: { contains: filters.q, mode: "insensitive" } } }];
        if (Number.isInteger(id) && id > 0) where.OR.push({ id });
    }
    const field = sort?.field === "total" ? "totalCents" : "createdAt";
    const orderBy = [{ [field]: sort?.order ?? "desc" }, { id: "desc" }];
    const [orders, total, byStatus] = await Promise.all([
        prisma.order.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit, include: { user: true, items: true } }),
        prisma.order.count({ where }),
        prisma.order.groupBy({ by: ["status"], _count: true })
    ]);
    const items = orders.map(o => ({ id: o.id, createdAt: o.createdAt, customer: o.user.name, email: o.user.email,
        items: o.items.reduce((n, i) => n + i.quantity, 0), total: o.totalCents, status: o.status }));
    const counts = Object.fromEntries(byStatus.map(b => [b.status, b._count]));
    return { applied, items, total, page, pages: Math.ceil(total / limit), counts };
}

// Any customer's order: that's what the role is for. Name, email, address: the most sensitive data we serve.
export async function getAdminOrder(id) {
    const o = await prisma.order.findUnique({ where: { id }, include: {
        items: { orderBy: { productId: "asc" } }, user: true, payments: true, events: { orderBy: { createdAt: "asc" } }
    } });
    if (!o) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    const people = await prisma.user.findMany({ where: { id: { in: o.events.map(e => e.byUserId).filter(Boolean) } } });
    const who = userId => people.find(u => u.id === userId)?.name ?? "the payment provider";
    return {
        ...toPublicOrder(o),
        customer: { name: o.user.name, email: o.user.email },
        giftWrap: o.giftWrap, giftNote: o.giftNote,
        payment: o.payments[0] ? { status: o.payments[0].status, reference: o.payments[0].providerId } : null,
        history: o.events.map(e => ({ from: e.fromStatus, to: e.toStatus, by: who(e.byUserId), at: e.createdAt })),
        allowedNext: allowedNext(o.status)
    };
}

// Every staff move goes through changeOrderStatus: the allowed moves, the guarded update, the history row
export async function moveOrder(id, to, byUserId) {
    if (to === "paid") throw new HttpError("Orders are marked paid by the payment provider only", 403, "PAID_BY_PROVIDER");
    const refund = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id }, include: { items: true, payments: true } });
        if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
        await changeOrderStatus(tx, order, to, byUserId);
        if (to !== "cancelled") return null;
        for (const i of order.items) {
            await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
            await tx.stockMovement.create({
                data: { productId: i.productId, change: i.quantity, reason: "cancelled", orderId: order.id, byUserId }
            });
        }
        // the refund happens outside our database, so first write down that it's needed
        const paid = order.payments.find(p => p.status === "succeeded");
        if (!paid) return null;
        await tx.payment.update({ where: { id: paid.id }, data: { status: "refund_pending" } });
        return paid;
    });
    // announced only now: the transaction has committed, so the change is really saved
    publish("order.status", { orderId: id, status: to });
    if (to === "cancelled") await announceStock((await prisma.orderItem.findMany({ where: { orderId: id }, select: { productId: true } })).map(i => i.productId));
    // then ask the provider, and write down the result. If the call fails, it stays pending, and staff can retry.
    if (refund) {
        try {
            await stripe.refunds.create({ payment_intent: refund.providerId });
            await prisma.payment.update({ where: { id: refund.id }, data: { status: "refunded" } });
        } catch (err) {
            logger.warn({ order: id, message: err.message }, "refund failed: left pending");
        }
    }
    return getAdminOrder(id);
}
