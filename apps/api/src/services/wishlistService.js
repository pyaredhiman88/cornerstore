import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { toPublicProduct } from "./productService.js";

// The products a customer saved for later, newest first, in the catalogue's own shape
export async function getWishlist(userId) {
    const rows = await prisma.wishlistItem.findMany({
        where: { userId, product: { isActive: true } }, include: { product: { include: { category: true } } },
        orderBy: { createdAt: "desc" }
    });
    return { items: rows.map(r => toPublicProduct(r.product)) };
}

// PUT and DELETE are both safe to repeat: saving twice keeps one row, removing twice is still removed
export async function addItem(userId, productId) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isActive) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    await prisma.wishlistItem.upsert({
        where: { userId_productId: { userId, productId } }, update: {}, create: { userId, productId }
    });
    return getWishlist(userId);
}

export async function removeItem(userId, productId) {
    await prisma.wishlistItem.deleteMany({ where: { userId, productId } });
    return getWishlist(userId);
}
