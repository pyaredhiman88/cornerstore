# Events

What the store announces, on the Kafka topic `orders` (three partitions, kept forever). Every event is JSON with the same
envelope: `id` (a UUID: readers use it to spot repeats), `type`, `version`, `at` (when it happened) and `data`.
The shapes are defined once, with Zod, in `apps/api/src/events/orderEvents.js`, and checked before sending and after reading.
The key is the order's id, so one order's events stay in order.

Events are never sent straight to Kafka. Each is written to the `outbox` table in the same transaction as the change it
describes, and the relay (`src/relay.js`, exactly one copy) sends it on and marks it. A crash can repeat an event, never lose one.

Without `KAFKA_BROKERS` (a laptop running the API alone, or a server with no room for Kafka) the API reads the outbox itself, once a
second, and runs the same readers in its own process (`src/events/withoutKafka.js`). Turning Kafka on later needs no change to them.

A reader skips a type it has no handler for, one it has never heard of included: a new event type never disturbs the old readers.

Rules for changing an event: adding an optional field is safe. Removing a field, renaming one or changing what one means is
a new version, published beside the old one until every reader has moved.

| Event | What it means | Published when | Data | Who reads it |
|---|---|---|---|---|
| `order.placed` | A customer placed an order. Its stock is taken. | In the order's own transaction, through the outbox (orderService) | orderId, userId, lines (productId, quantity, unitPriceCents at the time), totalCents | catalogue-sync |
| `order.paid` | The order's payment arrived. | In the payment's transaction, through the outbox (webhookService) | the same | sales-stats, order-emails |
| `order.cancelled` | The order was cancelled; its stock is back on the shelf. | In the cancel's transaction, through the outbox (orderService, adminOrderService) | the same | catalogue-sync |

No names, emails or addresses in any event: a reader that needs them looks them up by `userId`, if it's allowed to.

## Readers

Each reader is its own program and its own consumer group, so each gets every event and keeps its own place.

| Group | File | Does | Twice? |
|---|---|---|---|
| catalogue-sync | `src/consumers/catalogueSync.js` | clears cached product pages, queues search updates, tells watching screens; gives a cancelled sale item's place back | harmless |
| sales-stats | `src/consumers/salesStats.js` | adds paid lines to `product_sales_daily` (the dashboard's best sellers) | harmless: the event id is saved in `processed_events`, in the same transaction |
| order-emails | `src/consumers/orderEmails.js` | hands the confirmation email to the email queue | harmless: the job id and sent_at |
