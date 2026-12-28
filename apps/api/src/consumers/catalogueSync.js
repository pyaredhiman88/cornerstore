import { createConsumer } from "../events/createConsumer.js";
import { announceStock } from "../lib/stockEvents.js";
import { giveBack } from "../lib/saleGate.js";

// Catalogue sync: an order changed some products' stock. Their cached pages and search documents are stale, the screens
// watching them want the new label, and a cancelled order's places go back to the sale's doorman.
// Twice? Harmless: clearing a cache key, re-indexing and telling the screens can all be repeated.
// Fails? Dead letter topic after the retries: a stale page heals itself when its cached copy runs out.
// Replay? Safe, and pointless: it only refreshes what is there now.
const productIds = event => event.data.lines.map(l => l.productId);

await createConsumer("catalogue-sync", {
    "order.placed": event => announceStock(productIds(event)),
    "order.cancelled": async event => {
        await giveBack(event.data.lines);
        await announceStock(productIds(event));
    }
});
