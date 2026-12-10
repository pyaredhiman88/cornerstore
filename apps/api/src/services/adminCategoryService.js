import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { slugify } from "../lib/slug.js";

export async function listAdminCategories() {
    const rows = await prisma.category.findMany({
        orderBy: { name: "asc" }, include: { _count: { select: { products: true } } }
    });
    return rows.map(c => ({ id: c.id, name: c.name, slug: c.slug, products: c._count.products }));
}

// The slug is made once, from the name, and never changes: addresses and bookmarks point at it
export async function createCategory(name) {
    const slug = slugify(name);
    if (!slug) throw new HttpError("Please use some letters or numbers in the name", 400, "EMPTY_SLUG");
    try {
        return await prisma.category.create({ data: { name, slug } });
    } catch (err) {
        if (err.code === "P2002") throw new HttpError(`A category called ${name} already exists`, 409, "CATEGORY_EXISTS");
        throw err;
    }
}

// Renaming changes the name only
export async function renameCategory(id, name) {
    const { count } = await prisma.category.updateMany({ where: { id }, data: { name } });
    if (count === 0) throw new HttpError("Category not found", 404, "CATEGORY_NOT_FOUND");
}

// Our check gives the helpful message; the foreign key is the guarantee if two requests race
export async function deleteCategory(id) {
    const products = await prisma.product.count({ where: { categoryId: id } });
    if (products > 0) {
        const message = `This category has ${products} products. Move them to another category first.`;
        throw new HttpError(message, 409, "CATEGORY_IN_USE");
    }
    try {
        await prisma.category.delete({ where: { id } });
    } catch (err) {
        if (err.code === "P2003") throw new HttpError("This category still has products", 409, "CATEGORY_IN_USE");
        if (err.code === "P2025") throw new HttpError("Category not found", 404, "CATEGORY_NOT_FOUND");
        throw err;
    }
}
