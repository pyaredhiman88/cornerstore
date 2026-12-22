import { prismaRead } from "../db.js";
import { toCsv } from "../lib/csv.js";

// For the accountant: per region, for paid orders placed between two dates, what was sold, the tax collected,
// and the tax given back with refunds. Read from what each order stored, never worked out again.
export async function taxReport(from, to) {
    const rows = await prismaRead.$queryRaw`
        SELECT i.tax_region AS region,
               SUM(i.unit_price_cents * i.quantity)::int AS sales,
               SUM(i.tax_cents)::int AS tax
        FROM order_items i JOIN orders o ON o.id = i.order_id
        JOIN payments p ON p.order_id = o.id AND p.status = 'succeeded'
        WHERE o.created_at >= ${from} AND o.created_at < ${to}
        GROUP BY i.tax_region ORDER BY i.tax_region`;
    const refunds = await prismaRead.$queryRaw`
        SELECT MIN(i.tax_region) AS region, SUM(r.tax_cents)::int AS tax
        FROM refunds r JOIN orders o ON o.id = r.order_id JOIN order_items i ON i.order_id = o.id
        WHERE r.status = 'succeeded' AND r.created_at >= ${from} AND r.created_at < ${to}
        GROUP BY r.id`;
    const back = region => refunds.filter(r => r.region === region).reduce((sum, r) => sum + r.tax, 0);
    return toCsv(
        ["region", "sales_cents", "tax_collected_cents", "tax_refunded_cents"],
        rows.map(r => [r.region ?? "none", r.sales, r.tax, back(r.region)])
    );
}
