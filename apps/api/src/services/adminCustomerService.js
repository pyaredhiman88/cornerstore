import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { audit } from "../lib/audit.js";
import { formatPrice } from "../lib/money.js";
import { enqueueOrderConfirmation } from "../queues/email.js";
import { requestReset } from "./resetService.js";

// Forgiving: an email or part of one, a name, or an order number ("12", "#12", "order 12")
export async function searchCustomers(q) {
    const text = q.trim();
    const number = Number(text.replace(/^(order\s*)?#?/i, ""));
    const where = {
        deletedAt: null,
        OR: [{ email: { contains: text, mode: "insensitive" } }, { name: { contains: text, mode: "insensitive" } }]
    };
    if (Number.isInteger(number) && number > 0) where.OR.push({ orders: { some: { id: number } } });
    const users = await prisma.user.findMany({
        where,
        take: 20,
        orderBy: { id: "asc" },
        include: { _count: { select: { orders: true } } }
    });
    return users.map(u => ({ id: u.id, name: u.name, email: u.email, orders: u._count.orders }));
}

// One page for one customer: details, orders, notes, and one timeline gathered from the tables we already keep
export async function getCustomer(id) {
    const u = await prisma.user.findUnique({
        where: { id },
        include: {
            orders: { orderBy: { id: "desc" }, include: { events: true, payments: true, refunds: true } }
        }
    });
    if (!u) throw new HttpError("No such customer", 404, "CUSTOMER_NOT_FOUND");
    const [emails, notes, staffActions] = await Promise.all([
        prisma.email.findMany({ where: { userId: id } }),
        prisma.supportNote.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" } }),
        prisma.auditLog.findMany({ where: { entity: "user", entityId: id } })
    ]);
    const staff = await prisma.user.findMany({
        where: {
            id: { in: [...notes.map(n => n.createdBy), ...u.orders.flatMap(o => o.refunds.map(r => r.createdBy))] }
        }
    });
    const who = sid => staff.find(s => s.id === sid)?.name ?? "staff";
    const timeline = [
        ...u.orders.flatMap(o => [
            ...o.events.map(e => ({
                at: e.createdAt,
                text: e.fromStatus
                    ? `Order ${o.id}: ${e.fromStatus} → ${e.toStatus}`
                    : `Placed order ${o.id}, ${formatPrice(o.totalCents ?? 0)}`
            })),
            ...o.payments.map(p => ({
                at: p.createdAt,
                text: `Order ${o.id}: payment of ${formatPrice(p.amountCents)} ${p.status}`
            })),
            ...o.refunds.map(r => ({
                at: r.createdAt,
                text: `Order ${o.id}: refund of ${formatPrice(r.amountCents)} ${r.status}, by ${who(r.createdBy)}`
                    + `. Reason: ${r.reason}`
            }))
        ]),
        ...emails.map(e => ({ at: e.createdAt, text: `Email "${e.subject}": ${e.status.replace("_", " ")}` })),
        ...staffActions.map(a => ({ at: a.at, text: `Account: ${a.action.replace("account.", "").replace("_", " ")}` }))
    ].sort((a, b) => b.at - a.at);
    return {
        id: u.id,
        name: u.name,
        email: u.email,
        closing: !!u.deletionRequestedAt,
        orders: u.orders.map(o => ({ id: o.id, status: o.status, total: o.totalCents, createdAt: o.createdAt })),
        notes: notes.map(n => ({ id: n.id, body: n.body, by: who(n.createdBy), at: n.createdAt })),
        timeline
    };
}

export async function addNote(userId, body, byUserId) {
    await prisma.$transaction(async tx => {
        const note = await tx.supportNote.create({ data: { userId, body, createdBy: byUserId } });
        await audit(tx, byUserId, "support.note_added", "user", userId, null, { noteId: note.id });
    });
    return getCustomer(userId);
}

// Safe actions: the same service functions as the rest of the store, each written to the audit log
export async function resendConfirmation(userId, orderId, byUserId) {
    const order = await prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new HttpError("No such order for this customer", 404, "ORDER_NOT_FOUND");
    if (!["paid", "shipped", "delivered"].includes(order.status))
        throw new HttpError("Only a paid order has a confirmation", 409, "NOT_PAID");
    await enqueueOrderConfirmation(orderId, { resend: true });
    await audit(prisma, byUserId, "support.confirmation_resent", "user", userId, null, { orderId });
    return getCustomer(userId);
}

// A reset link goes to the customer's own address. Support never sets a password, and never changes an email on the phone.
export async function sendPasswordReset(userId, byUserId) {
    const u = await prisma.user.findUnique({ where: { id: userId } });
    if (!u || u.deletedAt) throw new HttpError("No such customer", 404, "CUSTOMER_NOT_FOUND");
    await requestReset(u.email);
    await audit(prisma, byUserId, "support.reset_link_sent", "user", userId, null, null);
    return getCustomer(userId);
}
