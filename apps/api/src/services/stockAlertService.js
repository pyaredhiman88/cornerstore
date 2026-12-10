import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";

// Is this customer waiting for this product?
export async function hasAlert(userId, productId) {
    const row = await prisma.stockAlert.findUnique({ where: { userId_productId: { userId, productId } } });
    return { requested: row !== null };
}

// Safe to repeat: two quick taps, or an outbox sending it again, still leave one row (the pair is the primary key)
export async function requestAlert(userId, productId) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isActive) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    // only while it's sold out: otherwise there's nothing to wait for
    if (product.stock > 0) throw new HttpError("It's in stock now", 409, "IN_STOCK");
    await prisma.stockAlert.upsert({
        where: { userId_productId: { userId, productId } }, update: {}, create: { userId, productId }
    });
    return { requested: true };
}

// The off switch for this kind of message: cancel the request
export async function cancelAlert(userId, productId) {
    await prisma.stockAlert.deleteMany({ where: { userId, productId } });
    return { requested: false };
}
