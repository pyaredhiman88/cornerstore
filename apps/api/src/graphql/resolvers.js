import { prisma } from "../db.js";

function toProduct(p) {
    return {
        id: p.id, name: p.name, price: p.priceCents, onSale: p.onSale,
        // only runs when the question asks for the category
        category: () => prisma.category.findUnique({ where: { id: p.categoryId } })
    };
}

export const rootValue = {
    async products({ onSale, limit }) {
        const where = { isActive: true };
        if (onSale) where.onSale = true;
        const rows = await prisma.product.findMany({
            where, orderBy: { id: "asc" }, take: Math.min(limit, 50)
        });
        return rows.map(toProduct);
    },
    async product({ id }) {
        const p = await prisma.product.findUnique({ where: { id } });
        return p && p.isActive ? toProduct(p) : null;
    }
};
