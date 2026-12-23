import { prisma } from "../db.js";
import { config } from "../config.js";
import { HttpError } from "../lib/HttpError.js";
import { cartSubtotal, discountFor, orderTotal } from "../lib/money.js";
import { cartDiscountFor } from "./discountService.js";
import { changeOrderStatus } from "../lib/orderStatus.js";
import { publish } from "../lib/events.js";
import { announceStock } from "../lib/stockEvents.js";
import { toCsv } from "../lib/csv.js";
import { taxFor } from "./checkoutService.js";
import { closeCheckout } from "./paymentService.js";
import { giveBack } from "../lib/saleGate.js";
import { publishEvent } from "../events/publishEvent.js";
import { logger } from "../logger.js";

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

// Four steps, all or none. Every query inside uses tx: one that doesn't runs outside, and a rollback can't undo it.
// In a flash sale, the doorman (middleware/saleDoor.js) has already turned away everyone who can't win.
export async function placeOrder(userId, { addressId, expectedTotal }) {
    // The tax first, outside the transaction: a call to another company doesn't belong inside a database lock.
    // Inside, priceOrder checks the cart is still the one the tax was worked out for.
    const before = await loadCheckout(prisma, userId, addressId);
    const subtotalBefore = cartSubtotal(before.rows.map(r => ({ price: r.product.priceCents, quantity: r.quantity })));
    const discountBefore = before.discount ? discountFor(subtotalBefore, before.discount.percent) : 0;
    const taxed = await taxFor(prisma, userId, addressId, before.rows, discountBefore);
    const placed = await prisma.$transaction(async (tx) => {
        const { discount, address, rows } = await loadCheckout(tx, userId, addressId);
        await takeStock(tx, rows);
        const priced = priceOrder(rows, discount, expectedTotal, taxed);
        return writeOrder(tx, userId, address, discount, priced);
    }).catch(err => {
        // P2002: two orders raced with the same code, and the unique rule on (user, code) let only one through
        if (err.code === "P2002") throw new HttpError("You have already used this discount code", 409, "DISCOUNT_ALREADY_USED");
        throw err;
    });
    // small: the id and what the row shows. The page asks the API for the rest.
    publish("order.created", { orderId: placed.id, status: placed.status, total: placed.total });
    await announceStock(placed.productIds);
    // the announcement, to whoever is listening. After the commit: a crash right here and the event is never sent
    await publishEvent("order.placed", { orderId: placed.id, userId, lines: placed.lines, totalCents: placed.total })
        .catch(err => logger.error({ err: err.message, orderId: placed.id }, "order.placed not sent"));
    return { id: placed.id, status: placed.status, total: placed.total };
}

async function loadCheckout(tx, userId, addressId) {
    // The same discount the checkout review shows: a code that has gone bad blocks the order
    const discount = await cartDiscountFor(tx, userId);
    if (discount?.problem) {
        throw new HttpError(`Discount code ${discount.code}: ${discount.problem}. Remove it to continue.`, 409, "DISCOUNT_PROBLEM");
    }

    const address = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!address) throw new HttpError("No such address", 404, "ADDRESS_NOT_FOUND");

    const rows = await tx.cartItem.findMany({
        where: { userId }, include: { product: true }, orderBy: { productId: "asc" }
    });
    if (rows.length === 0) throw new HttpError("Your cart is empty", 400, "CART_EMPTY");
    return { discount, address, rows };
}

async function takeStock(tx, rows) {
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
}

function priceOrder(rows, discount, expectedTotal, taxed) {
    // the tax was worked out for exactly these lines: if the cart changed since, it's the wrong tax
    const same = rows.length === taxed.lines.length && rows.every(r => taxed.lines.some(t => t.productId === r.productId));
    if (!same) {
        throw new HttpError("Your cart changed while we were working out the tax. Please review your order.", 409, "PRICE_CHANGED");
    }
    const lines = rows.map(r => {
        const t = taxed.lines.find(t => t.productId === r.productId);
        return { productId: r.productId, name: r.product.name, price: r.product.priceCents, quantity: r.quantity,
            tax: t.taxCents, rate: t.rate, region: t.region };
    });
    const subtotal = cartSubtotal(lines);
    const discountCents = discount ? discountFor(subtotal, discount.percent) : 0;
    const total = orderTotal(subtotal, discountCents) + taxed.tax;
    // the browser's total is a question, never an amount: compare it, don't use it
    if (total !== expectedTotal) {
        throw new HttpError("The price of an item in your cart has changed. Please review your order.", 409, "PRICE_CHANGED");
    }
    return { lines, discountCents, total, taxed };
}

async function writeOrder(tx, userId, address, discount, { lines, discountCents, total, taxed }) {
    const order = await tx.order.create({
        data: {
            userId, status: "pending", totalCents: total,
            taxCents: taxed.tax, shippingTaxCents: taxed.shippingTax, taxCalculationId: taxed.calculationId,
            termsVersion: config.TERMS_VERSION,
            discountCode: discount?.code ?? null, discountPercent: discount?.percent ?? null, discountCents,
            shipName: address.fullName, shipLine1: address.line1, shipLine2: address.line2,
            shipCity: address.city, shipPostcode: address.postcode, shipCountry: address.country
        }
    });
    await tx.orderItem.createMany({
        data: lines.map(l => ({
            orderId: order.id, productId: l.productId, quantity: l.quantity, unitPriceCents: l.price, productName: l.name,
            taxCents: l.tax, taxRate: l.rate, taxRegion: l.region
        }))
    });
    await tx.cartItem.deleteMany({ where: { userId } });
    await tx.cartDiscount.deleteMany({ where: { userId } });
    await tx.orderEvent.create({ data: { orderId: order.id, toStatus: "pending", byUserId: userId } });
    await tx.stockMovement.createMany({
        data: lines.map(l => ({ productId: l.productId, change: -l.quantity, reason: "order", orderId: order.id, byUserId: userId }))
    });
    return { id: order.id, status: order.status, total, productIds: lines.map(l => l.productId),
        lines: lines.map(l => ({ productId: l.productId, quantity: l.quantity, unitPriceCents: l.price })) };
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

// Every one of the customer's orders as CSV, one row per line, oldest first. Money as dollars ("45.00"):
// a spreadsheet is for people, and whole cents there only invite a wrong sum.
const dollars = cents => (cents / 100).toFixed(2);
export async function exportMyOrdersCsv(userId) {
    const orders = await prisma.order.findMany({
        where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { items: { orderBy: { productId: "asc" } } }
    });
    const rows = orders.flatMap(o => {
        const order = toPublicOrder(o);
        return order.lines.map(l => [
            order.id, order.createdAt, order.status, l.name, l.quantity, dollars(l.price), dollars(l.lineTotal), dollars(order.total)
        ]);
    });
    return toCsv(["order_id", "placed_at", "status", "product", "quantity", "unit_price", "line_total", "order_total"], rows);
}

// One order, and only if it's theirs: id and user in the same query
export async function getMyOrder(userId, id) {
    const order = await prisma.order.findFirst({
        where: { id, userId }, include: { items: { orderBy: { productId: "asc" } }, invoices: true }
    });
    if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    // which documents exist, so the page can offer them: the invoice, and a credit note for each refund
    const documents = order.invoices.filter(i => i.fileKey).map(i => ({ number: i.number, kind: i.kind }));
    return { ...toPublicOrder(order), documents };
}

// The order answers from its own copies: names, prices and the address as they were when it was placed
export function toPublicOrder(o) {
    const lines = o.items.map(i => ({
        productId: i.productId, name: i.productName, price: i.unitPriceCents, quantity: i.quantity,
        lineTotal: i.unitPriceCents * i.quantity,
        tax: i.taxCents ?? 0, taxRate: i.taxRate ?? null, taxRegion: i.taxRegion ?? null
    }));
    const subtotal = cartSubtotal(lines), total = o.totalCents ?? subtotal, tax = o.taxCents ?? 0;
    const address = o.shipName ? { fullName: o.shipName, line1: o.shipLine1, line2: o.shipLine2, city: o.shipCity,
        postcode: o.shipPostcode, country: o.shipCountry } : null;
    const discount = o.discountCents ?? 0;
    const shipping = total - subtotal + discount - tax;
    return { id: o.id, status: o.status, createdAt: o.createdAt, lines, subtotal, discount, shipping, tax, total, address,
        refunded: o.refundedCents ?? 0 };
}

// Cancel an unpaid order: the status, the event and every item's stock, together, and only once
// byUserId: who did it, for the history. The customer, or null when the store's own clean-up did
export async function cancelOrder(userId, id, byUserId = userId) {
    const result = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findFirst({ where: { id, userId }, include: { items: true } });
        if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
        if (order.status !== "pending") {
            throw new HttpError(`This order is ${order.status}, so it can't be cancelled`, 409, "NOT_CANCELLABLE");
        }
        // guarded: changeOrderStatus updates only while the status is still pending, so a second cancel changes nothing
        await changeOrderStatus(tx, order, "cancelled", byUserId);
        for (const i of order.items) {
            await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
            await tx.stockMovement.create({
                data: { productId: i.productId, change: i.quantity, reason: "cancelled", orderId: order.id, byUserId }
            });
        }
        return { id: order.id, status: "cancelled", items: order.items, productIds: order.items.map(i => i.productId), userId: order.userId, totalCents: order.totalCents };
    });
    // a sale item back on the shelf: its place at the door too
    await giveBack(result.items);
    publish("order.status", { orderId: id, status: "cancelled" });
    await announceStock(result.productIds);
    // the lines go with it: a reader needs to know which products came back
    await publishEvent("order.cancelled", { orderId: id, userId: result.userId, totalCents: result.totalCents,
        lines: result.items.map(i => ({ productId: i.productId, quantity: i.quantity, unitPriceCents: i.unitPriceCents })) })
        .catch(err => logger.error({ err: err.message, orderId: id }, "order.cancelled not sent"));
    return { id: result.id, status: result.status };
}

// The clean-up: an order still unpaid after 30 minutes gives its stock back, so other customers can buy it.
// A hundred at a time, oldest first: a long backlog is worked through over several runs, never in one huge transaction.
export async function cancelUnpaidOrders({ minutes = 30, batch = 100 } = {}) {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    const orders = await prisma.order.findMany({
        where: { status: "pending", createdAt: { lt: cutoff } }, select: { id: true, userId: true }, orderBy: { id: "asc" }, take: batch
    });
    let cancelled = 0, paying = 0;
    for (const order of orders) {
        if (!(await closeCheckout(order.id))) { paying++; continue; }
        try {
            await cancelOrder(order.userId, order.id, null);
            cancelled++;
        } catch (err) {
            // the customer cancelled it, or paid, a moment ago: nothing left to do
            if (err.code !== "NOT_CANCELLABLE" && err.code !== "BAD_STATUS_CHANGE") throw err;
        }
    }
    return { checked: orders.length, cancelled, paying };
}

