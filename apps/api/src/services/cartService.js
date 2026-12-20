import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { cartSubtotal, shippingFor, freeShippingRemaining, discountFor, orderTotal } from "../lib/money.js";
import { cartDiscountFor } from "./discountService.js";

// Names, prices and totals come from our own products table. The browser only says which product, and how many.
export async function getCart(userId) {
    const rows = await prisma.cartItem.findMany({
        where: { userId }, include: { product: true }, orderBy: { productId: "asc" }
    });
    const items = rows.map(r => ({
        productId: r.productId, name: r.product.name, price: r.product.priceCents,
        quantity: r.quantity, lineTotal: r.product.priceCents * r.quantity
    }));
    const subtotal = cartSubtotal(items);
    const shipping = shippingFor(subtotal);
    // A code with a problem stays in the cart but takes nothing off
    const applied = await cartDiscountFor(prisma, userId);
    const discount = applied && { ...applied, amount: applied.problem ? 0 : discountFor(subtotal, applied.percent) };
    return {
        items, subtotal, shipping, discount, total: orderTotal(subtotal, discount?.amount ?? 0),
        freeShippingRemaining: freeShippingRemaining(subtotal)
    };
}

// A guest has no saved cart, so the browser sends what it holds and gets it back priced: the same names,
// prices and shipping rule as a signed-in cart, from our own table (19.1)
export async function quoteCart(lines) {
    const products = await prisma.product.findMany({ where: { id: { in: lines.map(l => l.productId) }, isActive: true } });
    const items = products.map(p => {
        const quantity = lines.find(l => l.productId === p.id).quantity;
        return { productId: p.id, name: p.name, price: p.priceCents, quantity, lineTotal: p.priceCents * quantity };
    });
    const subtotal = cartSubtotal(items);
    return {
        items, subtotal, shipping: shippingFor(subtotal), discount: null, total: orderTotal(subtotal),
        freeShippingRemaining: freeShippingRemaining(subtotal)
    };
}

// The stock rules, in one place: a product can go in a cart only while it's active,
// and a cart never holds more of it than the stock, or 20.
const MAX_PER_PRODUCT = 20;

// The product, or null when it doesn't exist or isn't sold any more
async function activeProduct(productId) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    return product && product.isActive ? product : null;
}

// The most of this product a cart may hold, if it asks for `quantity`
function allowedQuantity(product, quantity) {
    return Math.min(quantity, product.stock, MAX_PER_PRODUCT);
}

// The 20 limit for a set quantity is checked by quantitySchema before this runs
async function sellable(productId, quantity) {
    const product = await activeProduct(productId);
    if (!product) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    if (product.stock < quantity) {
        const message = product.stock === 0 ? `Sorry, ${product.name} is out of stock` : `Only ${product.stock} left in stock`;
        throw new HttpError(message, 409, "NOT_ENOUGH_STOCK");
    }
}

// PUT sets the quantity, so sending the same request twice leaves the same cart
export async function setQuantity(userId, productId, quantity) {
    await sellable(productId, quantity);
    await prisma.cartItem.upsert({
        where: { userId_productId: { userId, productId } },
        update: { quantity },
        create: { userId, productId, quantity }
    });
    return getCart(userId);
}

export async function removeItem(userId, productId) {
    await prisma.cartItem.deleteMany({ where: { userId, productId } });
    return getCart(userId);
}

export async function clearCart(userId) {
    await prisma.cartItem.deleteMany({ where: { userId } });
    return getCart(userId);
}

// After sign in, the browser's items join the saved cart (never more than the stock, or 20).
// Two questions for the whole list, then one write: the same handful of queries for one item or for fifty.
export async function mergeCart(userId, items) {
    const productId = { in: items.map(i => i.productId) };
    const [products, saved] = await Promise.all([
        prisma.product.findMany({ where: { id: productId, isActive: true, stock: { gt: 0 } } }),
        prisma.cartItem.findMany({ where: { userId, productId } })
    ]);
    const rows = products.map(product => {
        const all = [...saved, ...items].filter(i => i.productId === product.id);
        const wanted = all.reduce((sum, i) => sum + i.quantity, 0);
        return { userId, productId: product.id, quantity: allowedQuantity(product, wanted) };
    });
    await prisma.$transaction([
        prisma.cartItem.deleteMany({ where: { userId, productId: { in: products.map(p => p.id) } } }),
        prisma.cartItem.createMany({ data: rows, skipDuplicates: true })   // a double click: the other request got there first
    ]);
    return getCart(userId);
}

// The exercise's solution (15.29): an old order's products go into the cart again, at today's prices. Only the customer's own order,
// and not one that's still waiting for payment. The same rules as everywhere else: active products, never more than the stock, or 20.
// Answers with the new cart, what was added, and what wasn't and why.
export async function reorder(userId, orderId) {
    const order = await prisma.order.findFirst({ where: { id: orderId, userId }, include: { items: { orderBy: { productId: "asc" } } } });
    if (!order) throw new HttpError("No such order", 404, "ORDER_NOT_FOUND");
    if (order.status === "pending") throw new HttpError("Pay for this order first, or cancel it", 409, "ORDER_PENDING");
    const added = [], skipped = [];
    for (const item of order.items) {
        const product = await activeProduct(item.productId);
        if (!product) { skipped.push({ name: item.productName, reason: "no longer sold" }); continue; }
        const key = { userId_productId: { userId, productId: item.productId } };
        const have = (await prisma.cartItem.findUnique({ where: key }))?.quantity ?? 0;
        const wanted = allowedQuantity(product, have + item.quantity);
        if (wanted <= have) { skipped.push({ name: product.name, reason: product.stock === 0 ? "out of stock" : "no more in stock" }); continue; }
        await prisma.cartItem.upsert({ where: key, update: { quantity: wanted }, create: { userId, productId: item.productId, quantity: wanted } });
        added.push({ name: product.name, quantity: wanted - have });
        if (wanted - have < item.quantity) skipped.push({ name: product.name, reason: `only ${wanted - have} left` });
    }
    return { cart: await getCart(userId), added, skipped };
}
