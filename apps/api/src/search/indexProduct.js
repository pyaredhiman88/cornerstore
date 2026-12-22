import { prisma } from "../db.js";
import { search, PRODUCTS, toDocument } from "./productIndex.js";
import { enqueue } from "../queues/queue.js";
import { logger } from "../logger.js";
import { forgetLists } from "../lib/cache.js";

// Bring one product's search document up to date. It takes an id and reads the product fresh, so a job that runs late,
// or twice, still sends what's true now. The document's id is the product's id: indexing again replaces it.
// refresh "wait_for": the call returns once the change can be found (up to a second). Then the cached search answers go,
// because one asked in that second holds the old answer. Only a background job may wait like this; never a customer's request.
export async function indexProduct(productId) {
    if (!search) return "no search engine";
    const result = await sendToIndex(productId);
    await forgetLists();
    return result;
}

async function sendToIndex(productId) {
    const product = await prisma.product.findUnique({ where: { id: productId }, include: { category: true } });
    if (!product || !product.isActive) {
        // gone, or hidden from the shop: it mustn't be found any more
        await search.delete({ index: PRODUCTS, id: String(productId), refresh: "wait_for" }).catch(err => {
            if (err.meta?.statusCode !== 404) throw err;
        });
        return "removed";
    }
    await search.index({ index: PRODUCTS, id: String(product.id), body: toDocument(product), refresh: "wait_for" });
    return "indexed";
}

// After a product's change has committed: ask the worker to update its search document. One waiting job per product is
// enough: while one waits, more changes add nothing (it reads the product fresh when it runs).
// The search index being a moment late is fine. If the jobs Redis is away, the next rebuild puts it right.
export async function queueIndex(productId) {
    if (!search) return;
    try {
        await enqueue("search", "index product", { productId }, { deduplication: { id: `product-${productId}` } });
    } catch (err) {
        logger.warn({ productId, err: err.message }, "search update not queued: the search index is behind until the next rebuild");
    }
}
