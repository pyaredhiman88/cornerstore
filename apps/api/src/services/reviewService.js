import { prisma } from "../db.js";
import { readerFor, markChanged } from "../lib/replica.js";
import { HttpError } from "../lib/HttpError.js";
import { decodeCursor, cutPage } from "../lib/pagination.js";
import { storeReviewPhoto } from "./imageService.js";

async function findProduct(id) {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product || !product.isActive) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
}

function toPublicReview(r) {
    return {
        id: r.id, rating: r.rating, body: r.body, photo: r.photo, author: r.user.name, createdAt: r.createdAt
    };
}

export async function listReviews(productId, page) {
    await findProduct(productId);
    return reviewPage(productId, page);
}

// One page of a product's reviews, newest first. Doesn't check the product exists.
export async function reviewPage(productId, { cursor, limit }) {
    const where = { productId };
    if (cursor) {
        const after = decodeCursor(cursor);
        where.OR = [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } }
        ];
    }
    const rows = await (await readerFor(`product:${productId}`)).review.findMany({
        where, include: { user: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1
    });
    const { items, nextCursor } = cutPage(rows, limit);
    return { items: items.map(toPublicReview), nextCursor };
}

// file: an optional photo, from a multipart request
export async function addReview(productId, { userId, rating, body, file }) {
    await findProduct(productId);
    const photo = file ? await storeReviewPhoto(file) : null;
    try {
        const review = await prisma.review.create({
            data: { productId, userId, rating, body, photo: photo?.path }, include: { user: true }
        });
        // the reviewer's page reloads at once: their review must be on it
        await markChanged(`product:${productId}`);
        return toPublicReview(review);
    } catch (err) {
        await photo?.remove();
        if (err.code === "P2002") throw new HttpError("You have already reviewed this product", 409, "REVIEW_EXISTS");
        if (err.code === "P2003") throw new HttpError("No such user", 422, "UNKNOWN_USER");
        throw err;
    }
}

// How many reviews a product has and their average rating (null when there are none)
export async function reviewSummary(productId) {
    const { _count, _avg } = await (await readerFor(`product:${productId}`)).review.aggregate({
        where: { productId }, _count: { _all: true }, _avg: { rating: true }
    });
    const average = _avg.rating === null ? null : Math.round(_avg.rating * 10) / 10;
    return { count: _count._all, averageRating: average };
}
