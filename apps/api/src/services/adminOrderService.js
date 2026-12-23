import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { NEXT, changeOrderStatus } from "../lib/orderStatus.js";
import { toPublicOrder } from "./orderService.js";
import { publish } from "../lib/events.js";
import { announceStock } from "../lib/stockEvents.js";
import { randomUUID } from "node:crypto";
import { createRefund, refundSummary } from "./refundService.js";
import { publishEvent } from "../events/publishEvent.js";
import { logger } from "../logger.js";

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
        items: { orderBy: { productId: "asc" } }, user: true, payments: true, events: { orderBy: { createdAt: "asc" } },
        refunds: { orderBy: { createdAt: "asc" } }
    } });
    if (!o) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    const ids = [...o.events.map(e => e.byUserId), ...o.refunds.map(r => r.createdBy)].filter(Boolean);
    const people = await prisma.user.findMany({ where: { id: { in: ids } } });
    const { paid, refunded, left } = await refundSummary(prisma, id);
    const who = userId => people.find(u => u.id === userId)?.name ?? "the payment provider";
    return {
        ...toPublicOrder(o),
        customer: { name: o.user.name, email: o.user.email },
        payment: o.payments[0] ? { status: o.payments[0].status, reference: o.payments[0].providerId } : null,
        history: o.events.map(e => ({ from: e.fromStatus, to: e.toStatus, by: who(e.byUserId), at: e.createdAt })),
        allowedNext: allowedNext(o.status),
        money: { paid, refunded, left, settled: o.refundedCents },
        refunds: o.refunds.map(r => ({ id: r.id, amount: r.amountCents, reason: r.reason, status: r.status,
            items: r.items, restock: r.restock, by: who(r.createdBy), at: r.createdAt }))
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
        // a paid order gives all its money back: a refund row, made after this commits
        return order.payments.some(p => p.status === "succeeded");
    });
    // announced only now: the transaction has committed, so the change is really saved
    publish("order.status", { orderId: id, status: to });
    if (to === "cancelled") {
        const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
        await announceStock(order.items.map(i => i.productId));
        await publishEvent("order.cancelled", { orderId: id, userId: order.userId, totalCents: order.totalCents,
            lines: order.items.map(i => ({ productId: i.productId, quantity: i.quantity, unitPriceCents: i.unitPriceCents })) })
            .catch(err => logger.error({ err: err.message, orderId: id }, "order.cancelled not sent"));
    }
    // the same path as any refund: the checks, the key, and Stripe's webhook to say it's done.
    // The stock went back with the cancel above, so restock stays off.
    if (refund) {
        const { left } = await refundSummary(prisma, id);
        if (left > 0) await createRefund(id, { amount: left, reason: "Order cancelled", key: randomUUID() }, byUserId);
    }
    return getAdminOrder(id);
}
