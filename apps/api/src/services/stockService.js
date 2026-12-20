import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { forgetProduct } from "../lib/cache.js";
import { announceStock } from "../lib/stockEvents.js";

export const REASONS = ["delivery", "damaged", "return", "stocktake", "correction"];

// Send the change, never the total: stock = stock + change, whatever it is at that instant.
// A removal only goes through while there's enough. Both rows, or neither.
export async function adjustStock(productId, { change, reason, note }, byUserId) {
    const result = await adjustStockOnce(productId, { change, reason, note }, byUserId);
    await forgetProduct(productId);   // a delivery can bring a product back into every list
    await announceStock([productId]);
    return result;
}

async function adjustStockOnce(productId, { change, reason, note }, byUserId) {
    return prisma.$transaction(async (tx) => {
        const where = { id: productId };
        if (change < 0) where.stock = { gte: -change };
        const { count } = await tx.product.updateMany({ where, data: { stock: { increment: change } } });
        if (count === 0) {
            const p = await tx.product.findUnique({ where: { id: productId } });
            if (!p) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
            throw new HttpError(`You can't remove ${-change}. Only ${p.stock} are in stock.`, 409, "NOT_ENOUGH_STOCK");
        }
        await tx.stockMovement.create({ data: { productId, change, reason, note, byUserId } });
        const { stock } = await tx.product.findUnique({ where: { id: productId } });
        return { stock };
    });
}

// A stocktake: staff counted the shelf. Still stored as a change, worked out against the stock at that instant.
export async function countStock(productId, counted, note, byUserId) {
    const result = await countStockOnce(productId, counted, note, byUserId);
    await forgetProduct(productId);   // a delivery can bring a product back into every list
    await announceStock([productId]);
    return result;
}

async function countStockOnce(productId, counted, note, byUserId) {
    return prisma.$transaction(async (tx) => {
        const p = await tx.product.findUnique({ where: { id: productId } });
        if (!p) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
        const change = counted - p.stock;
        const { count } = await tx.product.updateMany({ where: { id: productId, stock: p.stock }, data: { stock: counted } });
        if (count === 0) {
            throw new HttpError("The stock changed while you were counting. Please try again.", 409, "STOCK_CHANGED");
        }
        await tx.stockMovement.create({ data: { productId, change, reason: "stocktake", note, byUserId } });
        return { stock: counted };
    });
}

export async function listMovements(productId) {
    const rows = await prisma.stockMovement.findMany({ where: { productId }, orderBy: { id: "desc" }, take: 20 });
    return rows.map(m => ({ id: m.id, change: m.change, reason: m.reason, note: m.note, orderId: m.orderId, at: m.createdAt }));
}
