import { createConsumer } from "../events/createConsumer.js";

// Sales stats: units and revenue per product per day, for the admin's dashboard. A sale is a sale when the money arrives,
// so it counts order.paid and nothing else.
// Twice? It adds, so it isn't safe by itself: idempotent, the event's id is recorded with the work, and a repeat is refused.
// Fails? Each event stands alone: after its retries it goes to the dead letter topic, and the rest carry on.
// Replay? Safe: it calculates. Empty product_sales_daily and its processed_events rows, reset the group, and it rebuilds.
await createConsumer("sales-stats", {
    "order.paid": async (event, tx) => {
        const day = event.at.slice(0, 10);
        for (const l of event.data.lines) {
            await tx.$executeRaw`
                INSERT INTO product_sales_daily (product_id, day, units, revenue_cents)
                VALUES (${l.productId}, ${day}::date, ${l.quantity}, ${l.quantity * l.unitPriceCents})
                ON CONFLICT (product_id, day) DO UPDATE
                SET units = product_sales_daily.units + EXCLUDED.units,
                    revenue_cents = product_sales_daily.revenue_cents + EXCLUDED.revenue_cents`;
        }
    }
}, { idempotent: true });
