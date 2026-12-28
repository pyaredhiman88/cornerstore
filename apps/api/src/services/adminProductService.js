import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { slugify } from "../lib/slug.js";
import { audit } from "../lib/audit.js";
import { forgetProduct } from "../lib/cache.js";

const SORT_FIELD = { name: "name", price: "priceCents", stock: "stock", createdAt: "createdAt" };

// The staff view of a product: the exact stock, whether it's active, when it was added.
// A separate function from toPublicProduct, so a mistake here can't leak to the shop.
export function toAdminProduct(p) {
    return {
        id: p.id, name: p.name, price: p.priceCents, stock: p.stock, isActive: p.isActive,
        onSale: p.onSale, image: p.image, category: p.category?.name ?? null, createdAt: p.createdAt
    };
}

export async function listAdminProducts({ filters, sort, page, limit, applied }) {
    const where = {};
    if (filters.q) where.name = { contains: filters.q, mode: "insensitive" };
    if (filters.status) where.isActive = filters.status === "active";
    if (filters.stock === "low") where.stock = { lt: 5 };
    if (filters.category) where.category = { slug: filters.category };
    const orderBy = sort ? [{ [SORT_FIELD[sort.field]]: sort.order }, { id: "asc" }] : { id: "asc" };

    const [products, total] = await Promise.all([
        prisma.product.findMany({
            where, orderBy, skip: (page - 1) * limit, take: limit, include: { category: true }
        }),
        prisma.product.count({ where })
    ]);
    return { applied, items: products.map(toAdminProduct), total, page, pages: Math.ceil(total / limit) };
}

export async function getAdminProduct(id) {
    const p = await prisma.product.findUnique({ where: { id }, include: { category: true } });
    if (!p) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    // the newest upload's state: "processing" while its sizes are being made, so the admin page knows to wait
    const newest = await prisma.productImage.findFirst({ where: { productId: id }, orderBy: { id: "desc" }, select: { status: true } });
    return { ...toAdminProduct(p), description: p.description, imageAlt: p.imageAlt ?? "", categorySlug: p.category?.slug ?? null,
        imageStatus: newest?.status ?? "ready" };
}

// The form sends a category's slug; the table stores its id. A category that's gone is a clear 400.
async function categoryId(slug) {
    const category = await prisma.category.findUnique({ where: { slug } });
    if (!category) throw new HttpError("That category doesn't exist any more", 400, "UNKNOWN_CATEGORY");
    return category.id;
}

// Until it has a photo, a new product shows our placeholder picture
// A product's address comes from its name, once: a rename keeps the old address, so links keep working
async function newSlug(name) {
    const base = slugify(name) || "product";
    let slug = base;
    for (let n = 2; await prisma.product.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
    return slug;
}

export async function createProduct({ category, price, ...fields }) {
    const p = await prisma.product.create({
        data: { image: "/images/placeholder.svg", ...fields, slug: await newSlug(fields.name), priceCents: price, categoryId: await categoryId(category) }
    });
    await forgetProduct(p.id);
    return getAdminProduct(p.id);
}

// Only the fields that were sent. A price change and its history row: both, or neither.
export async function updateProduct(id, { category, price, ...fields }, byUserId) {
    const data = { ...fields };
    if (category !== undefined) data.categoryId = await categoryId(category);
    await prisma.$transaction(async (tx) => {
        const before = await tx.product.findUnique({ where: { id } });
        if (!before) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
        if (price !== undefined && price !== before.priceCents) {
            data.priceCents = price;
            await tx.priceChange.create({ data: { productId: id, oldCents: before.priceCents, newCents: price, byUserId } });
        }
        await tx.product.update({ where: { id }, data });
        // only what changed: the old values and the new
        const changed = Object.keys(data).filter(k => String(data[k]) !== String(before[k]));
        await audit(tx, byUserId, "product.updated", "product", id,
            Object.fromEntries(changed.map(k => [k, before[k]])), Object.fromEntries(changed.map(k => [k, data[k]])));
    });
    await forgetProduct(id);
    return getAdminProduct(id);
}
