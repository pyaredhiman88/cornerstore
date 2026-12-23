import { createConsumer } from "../events/createConsumer.js";
import { prisma } from "../db.js";

// Sales stats: units and revenue per product per day, for the admin's dashboard. A sale is a sale when the money arrives,
// so it counts order.paid and nothing else.
// Twice? NOT SAFE YET: it adds, so a repeat counts the order twice.
await createConsumer("sales-stats", {
    "order.paid": async event => {
        const day = event.at.slice(0, 10);
        for (const l of event.data.lines) {
            await prisma.$executeRaw`
                INSERT INTO product_sales_daily (product_id, day, units, revenue_cents)
                VALUES (${l.productId}, ${day}::date, ${l.quantity}, ${l.quantity * l.unitPriceCents})
                ON CONFLICT (product_id, day) DO UPDATE
                SET units = product_sales_daily.units + EXCLUDED.units,
                    revenue_cents = product_sales_daily.revenue_cents + EXCLUDED.revenue_cents`;
        }
    }
});
