import { prisma } from "../db.js";
import { publish } from "./events.js";
import { stockLabel } from "./stockLabel.js";

// After a transaction that changed stock: tell anyone watching these products. Called after the commit, never inside it.
export async function announceStock(productIds) {
    const products = await prisma.product.findMany({ where: { id: { in: [...new Set(productIds)] } }, select: { id: true, stock: true } });
    for (const p of products) publish("stock.changed", { productId: p.id, label: stockLabel(p.stock) });
}
