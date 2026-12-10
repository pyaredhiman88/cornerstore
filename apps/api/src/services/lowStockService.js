import { prisma } from "../db.js";

const SOLD = ["paid", "shipped", "delivered"];

// Active products at or below the threshold, lowest first. Sold in the last 30 days counts only orders that really sold
// something, and the LEFT JOINs keep the products that sold nothing (they show 0, they don't vanish).
export async function listLowStock({ threshold, page }, limit = 20) {
    const rows = await prisma.$queryRaw`
        SELECT p.id, p.name, c.name AS category, p.stock,
               COALESCE(SUM(oi.quantity) FILTER (
                   WHERE o.status = ANY(${SOLD}) AND o.created_at >= now() - interval '30 days'), 0)::int AS sold
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN order_items oi ON oi.product_id = p.id
        LEFT JOIN orders o ON o.id = oi.order_id
        WHERE p.is_active AND p.stock <= ${threshold}
        GROUP BY p.id, c.name
        ORDER BY p.stock ASC, p.id ASC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}`;
    const total = await prisma.product.count({ where: { isActive: true, stock: { lte: threshold } } });
    return { threshold, items: rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
