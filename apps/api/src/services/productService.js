import client from "prom-client";
import { readerFor } from "../lib/replica.js";
import { search } from "../search/productIndex.js";
import { searchProducts } from "../search/searchProducts.js";
import { logger } from "../logger.js";

import { stockLabel } from "../lib/stockLabel.js";
import { HttpError } from "../lib/HttpError.js";
import { cached, cachedList, keyFrom } from "../lib/cache.js";
import { reviewPage, reviewSummary } from "./reviewService.js";

const searchFallbacks = new client.Counter({ name: "search_fallbacks_total", help: "Searches the database answered because the search engine couldn't" });

const SORT_FIELD = { name: "name", price: "priceCents", createdAt: "createdAt" };

// Only the columns toPublicProduct needs (plus isActive for the 404 check), so internal
// columns such as costCents and supplierNote are never read from the database
const PUBLIC_COLUMNS = {
    id: true, slug: true, name: true, priceCents: true, onSale: true, image: true, imageAlt: true, description: true,
    stock: true, isActive: true, category: { select: { slug: true } }
};

export function toPublicProduct(p) {
    return {
        id: p.id, slug: p.slug, name: p.name, price: p.priceCents, onSale: p.onSale, image: p.image, imageAlt: p.imageAlt,
        category: p.category?.slug ?? null, description: p.description, inStock: p.stock > 0, stockLabel: stockLabel(p.stock)
    };
}

const ONE_MINUTE = 60;

// The same list for every customer, so one copy serves them all. The key holds everything the answer depends on.
export function listProducts(list) {
    const key = keyFrom({ ...list.filters, sort: list.applied.sort, page: list.page, limit: list.limit });
    return cachedList(`products:${key}`, ONE_MINUTE, () => findProducts(list));
}

// A search goes to the search engine when there is one. It says which products, in what order, with counts beside them;
// the products themselves come from the database, so a price on screen is never the search engine's older copy.
// The search engine away: the database search, worse but working. Search is a nice extra, not the till.
async function findProducts(list) {
    const { filters, sort, page, limit, applied } = list;
    if (filters.q && search) {
        try {
            const found = await searchProducts({ ...filters, sort, page, limit });
            const rows = await (await readerFor("catalogue")).product.findMany({
                where: { id: { in: found.ids }, isActive: true }, include: { category: true }
            });
            const byId = new Map(rows.map(p => [p.id, p]));
            const items = found.ids.filter(id => byId.has(id)).map(id => {
                const { description, inStock, ...item } = toPublicProduct(byId.get(id));
                return item;
            });
            return { applied, items, total: found.total, page, pages: Math.ceil(found.total / limit), facets: found.facets };
        } catch (err) {
            searchFallbacks.inc();
            logger.warn({ err: err.message }, "search engine unavailable: searching the database instead");
        }
    }
    return findInDatabase(list);
}

async function findInDatabase({ filters, sort, page, limit, applied }) {
    const where = { isActive: true };
    if (filters.q) where.name = { contains: filters.q, mode: "insensitive" };
    if (filters.category) where.category = { slug: filters.category };
    if (filters.onSale) where.onSale = true;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        where.priceCents = { gte: filters.minPrice, lte: filters.maxPrice };
    }
    const orderBy = sort ? [{ [SORT_FIELD[sort.field]]: sort.order }, { id: "asc" }]
                         : { id: "asc" };

    const db = await readerFor("catalogue");
    const [products, total] = await Promise.all([
        db.product.findMany({
            where, orderBy, skip: (page - 1) * limit, take: limit, include: { category: true }
        }),
        db.product.count({ where })
    ]);
    const items = products.map(p => {
        const { description, inStock, ...item } = toPublicProduct(p);
        return item;
    });
    return { applied, items, total, page, pages: Math.ceil(total / limit) };
}


export async function getProductBySlug(slug) {
    const product = await (await readerFor("catalogue")).product.findUnique({ where: { slug }, select: PUBLIC_COLUMNS });
    if (!product || !product.isActive) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    return toPublicProduct(product);
}

export async function getProduct(id) {
    // "no such product" is an answer too, and worth a copy: made-up ids can't walk past the cache to the database
    const product = await cached(`product:${id}`, ONE_MINUTE, () => findProduct(id));
    if (!product.id) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    return product;
}

async function findProduct(id) {
    const product = await (await readerFor(`product:${id}`)).product.findUnique({ where: { id }, select: PUBLIC_COLUMNS });
    return product?.isActive ? toPublicProduct(product) : {};
}

// Everything the product page needs in one request: the product, its review totals
// and the first page of reviews. The rest come from /products/:id/reviews?cursor=...
export async function getProductPage(id, { limit }) {
    const [product, summary, reviews] = await Promise.all([
        getProduct(id), reviewSummary(id), reviewPage(id, { limit })
    ]);
    return { product, reviews: { ...summary, ...reviews } };
}
