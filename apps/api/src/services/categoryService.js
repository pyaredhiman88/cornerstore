import { poolFor } from "../lib/replica.js";
import { HttpError } from "../lib/HttpError.js";

export async function listCategories() {
    const sql = "SELECT c.slug, c.name, COUNT(p.id)::int AS count FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.id";
    const result = await (await poolFor("catalogue")).query(sql);
    return result.rows;
}

export async function listCategoryProducts(slug, { page, limit }) {
    const found = await (await poolFor("catalogue")).query("SELECT id FROM categories WHERE slug = $1", [slug]);
    if (!found.rows[0]) throw new HttpError("Category not found", 404, "CATEGORY_NOT_FOUND");
    const sql = 'SELECT id, name, price_cents AS price, on_sale AS "onSale" FROM products WHERE category_id = $1 ORDER BY id LIMIT $2 OFFSET $3';
    const result = await (await poolFor("catalogue")).query(sql, [found.rows[0].id, limit, (page - 1) * limit]);
    return result.rows;
}
