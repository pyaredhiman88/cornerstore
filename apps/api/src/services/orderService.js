import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { cartSubtotal, shippingFor } from "../lib/money.js";
import { changeOrderStatus } from "../lib/orderStatus.js";
import { publish } from "../lib/events.js";
import { announceStock } from "../lib/stockEvents.js";

// Demo orders for the seed only (Section 12): no cart, no checks. Customers order through placeOrder.
export async function seedOrder(userId, items) {
    return prisma.$transaction(async (tx) => {
        const order = await tx.order.create({ data: { userId } });

        const products = await tx.product.findMany({ where: { id: { in: items.map(i => i.productId) } } });
        await tx.orderItem.createMany({
            data: items.map(i => {
                const p = products.find(p => p.id === i.productId);
                return { orderId: order.id, productId: p.id, quantity: i.quantity, unitPriceCents: p.priceCents, productName: p.name };
            })
        });

        for (const i of items) {
            await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: i.quantity } } });
        }
        return order;
    });
}

// Five changes, all or none. Every query inside uses tx: one that doesn't runs outside, and a rollback can't undo it.
export async function placeOrder(userId, { addressId, expectedTotal }) {
    const placed = await prisma.$transaction(async (tx) => {
        const address = await tx.address.findFirst({ where: { id: addressId, userId } });
        if (!address) throw new HttpError("No such address", 404, "ADDRESS_NOT_FOUND");

        const rows = await tx.cartItem.findMany({
            where: { userId }, include: { product: true }, orderBy: { productId: "asc" }
        });
        if (rows.length === 0) throw new HttpError("Your cart is empty", 400, "CART_EMPTY");

        // The guard: check and take the stock in one statement. If there isn't enough, no row matches.
        for (const r of rows) {
            const { count } = await tx.product.updateMany({
                where: { id: r.productId, isActive: true, stock: { gte: r.quantity } },
                data: { stock: { decrement: r.quantity } }
            });
            if (count === 0) throw new HttpError(`Sorry, ${r.product.name} just sold out`, 409, "OUT_OF_STOCK", undefined, {
                product: { id: r.productId, name: r.product.name }
            });
        }

        const lines = rows.map(r => ({
            productId: r.productId, name: r.product.name, price: r.product.priceCents, quantity: r.quantity
        }));
        const subtotal = cartSubtotal(lines);
        const total = subtotal + shippingFor(subtotal);
        // the browser's total is a question, never an amount: compare it, don't use it
        if (total !== expectedTotal) {
            throw new HttpError("The price of an item in your cart has changed. Please review your order.", 409, "PRICE_CHANGED");
        }

        const order = await tx.order.create({
            data: {
                userId, status: "pending", totalCents: total,
                shipName: address.fullName, shipLine1: address.line1, shipLine2: address.line2,
                shipCity: address.city, shipPostcode: address.postcode, shipCountry: address.country
            }
        });
        await tx.orderItem.createMany({
            data: lines.map(l => ({
                orderId: order.id, productId: l.productId, quantity: l.quantity, unitPriceCents: l.price, productName: l.name
            }))
        });
        await tx.cartItem.deleteMany({ where: { userId } });
        await tx.orderEvent.create({ data: { orderId: order.id, toStatus: "pending", byUserId: userId } });
        await tx.stockMovement.createMany({
            data: lines.map(l => ({ productId: l.productId, change: -l.quantity, reason: "order", orderId: order.id, byUserId: userId }))
        });
        return { id: order.id, status: order.status, total, productIds: lines.map(l => l.productId) };
    });
    // small: the id and what the row shows. The page asks the API for the rest.
    publish("order.created", { orderId: placed.id, status: placed.status, total: placed.total });
    await announceStock(placed.productIds);
    return { id: placed.id, status: placed.status, total: placed.total };
}

// The signed-in customer's orders, newest first: summaries, a page at a time
export async function listMyOrders(userId, { page, limit }) {
    const where = { userId };
    const [orders, total] = await Promise.all([
        prisma.order.findMany({
            where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * limit, take: limit,
            include: { items: { select: { quantity: true, unitPriceCents: true } } }
        }),
        prisma.order.count({ where })
    ]);
    const items = orders.map(o => ({
        id: o.id, createdAt: o.createdAt, status: o.status,
        total: o.totalCents ?? o.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
        itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0)
    }));
    return { items, total, page, pages: Math.ceil(total / limit) };
}

// One order, and only if it's theirs: id and user in the same query
export async function getMyOrder(userId, id) {
    const order = await prisma.order.findFirst({ where: { id, userId }, include: { items: { orderBy: { productId: "asc" } } } });
    if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    return toPublicOrder(order);
}

// The order answers from its own copies: names, prices and the address as they were when it was placed
export function toPublicOrder(o) {
    const lines = o.items.map(i => ({
        productId: i.productId, name: i.productName, price: i.unitPriceCents, quantity: i.quantity, lineTotal: i.unitPriceCents * i.quantity
    }));
    const subtotal = cartSubtotal(lines), total = o.totalCents ?? subtotal;
    const address = o.shipName ? { fullName: o.shipName, line1: o.shipLine1, line2: o.shipLine2, city: o.shipCity,
        postcode: o.shipPostcode, country: o.shipCountry } : null;
    return { id: o.id, status: o.status, createdAt: o.createdAt, lines, subtotal, shipping: total - subtotal, total, address };
}

// Cancel an unpaid order: the status, the event and every item's stock, together, and only once
export async function cancelOrder(userId, id) {
    const result = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findFirst({ where: { id, userId }, include: { items: true } });
        if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
        if (order.status !== "pending") {
            throw new HttpError(`This order is ${order.status}, so it can't be cancelled`, 409, "NOT_CANCELLABLE");
        }
        // guarded: changeOrderStatus updates only while the status is still pending, so a second cancel changes nothing
        await changeOrderStatus(tx, order, "cancelled", userId);
        for (const i of order.items) {
            await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
            await tx.stockMovement.create({
                data: { productId: i.productId, change: i.quantity, reason: "cancelled", orderId: order.id, byUserId: userId }
            });
        }
        return { id: order.id, status: "cancelled", productIds: order.items.map(i => i.productId) };
    });
    publish("order.status", { orderId: id, status: "cancelled" });
    await announceStock(result.productIds);
    return { id: result.id, status: result.status };
}
