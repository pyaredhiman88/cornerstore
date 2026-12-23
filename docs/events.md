# Events

What the store announces, on the Kafka topic `orders` (three partitions, kept forever). Every event is JSON with the same
envelope: `id` (a UUID: readers use it to spot repeats), `type`, `version`, `at` (when it happened) and `data`.
The shapes are defined once, with Zod, in `apps/api/src/events/orderEvents.js`, and checked before sending and after reading.
The key is the order's id, so one order's events stay in order.

Rules for changing an event: adding an optional field is safe. Removing a field, renaming one or changing what one means is
a new version, published beside the old one until every reader has moved.

| Event | What it means | Published when | Data | Who reads it |
|---|---|---|---|---|
| `order.placed` | A customer placed an order. Its stock is taken. | After the order's transaction commits (orderService) | orderId, userId, lines (productId, quantity, unitPriceCents at the time), totalCents | |
| `order.paid` | The order's payment arrived. | After the payment's transaction commits (webhookService) | the same | |
| `order.cancelled` | The order was cancelled; its stock is back on the shelf. | After the cancel's transaction commits (orderService, adminOrderService) | the same | |

No names, emails or addresses in any event: a reader that needs them looks them up by `userId`, if it's allowed to.
