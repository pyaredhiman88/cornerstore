# Returns and refunds

Status: design, not built. Written 2026-12-28.

A customer asks to return delivered items, staff approve and inspect them, and the money goes back to the card that paid.
Postgres decides, the payments queue moves the money, and Kafka tells everyone else.

## Rules
1. Every event is written to the outbox in the same transaction as the change it describes.
2. Money moves only in a payments queue job, using Stripe's idempotency key. No request or Kafka reader calls Stripe to refund.
3. Every reader says what happens if an event comes twice, and whether it's safe to replay.
4. No names, emails or addresses in events, nor the customer's written reason, which may contain them.

## The return
`requested` → `approved` or `rejected`; `approved` → `received` → `inspected`. The customer can cancel until it's received.
The order stays `delivered`, because one order can have several returns.

Inspection is one transaction with the order locked. It records what was accepted, puts sellable items back in stock,
writes a `pending` refund and adds the event. The server works out the amount: line price, less its share of the discount,
plus its tax. Nobody can return more than was bought, or be refunded more than was paid.

## The refund
1. After the commit, a `send refund` job is queued. Every five minutes a sweep queues any `pending` refund that was missed.
2. The job sends the amount and key fixed on the refund's row, with our refund id in the metadata. A repeat within a day gets
   the same refund back. Near 24 hours Stripe may forget the key, so the job looks for our id at Stripe first. If that
   lookup fails, it doesn't send.
3. Only a definite refusal marks a refund `failed`. After a timeout it stays `pending` and is tried again.
4. Stripe's webhook marks it `succeeded`. Retry-safe payments jobs then issue the credit note and reverse the tax.
5. A refund can succeed and later fail. It becomes `reversed`, and staff repay the customer another way.

Goodwill refunds and paid cancellations take the same path, without a return.

## Events
All on the `orders` topic, keyed by order id: `return.requested`, `return.approved`, `return.rejected`, `return.received`,
`return.inspected`, `refund.succeeded`, `refund.reversed`. They carry ids, lines and amounts.

| Reader | Reads | Does | Twice? | Replay? |
|---|---|---|---|---|
| order-emails | every `return.*`, `refund.succeeded` | queues the customer's email | harmless: one unique key per message | **Never**: it acts on the world, and older emails have no key |
| catalogue-sync | `return.inspected` | refreshes restocked products | harmless: it only refreshes | safe, and pointless |
| sales-stats | `refund.succeeded`, `refund.reversed` | updates refunded units and revenue | refused: `processed_events` | safe, if its table and `processed_events` rows are emptied first |

## Order of work
1. Readers skip event types they don't know. Today they send them to `orders.dlq`, so this ships everywhere first.
2. Alerts for reader lag, dead letters, outbox age and old `pending` refunds.
3. Move today's refunds to the queue job, then add returns and their screens.

Account deletion waits for open returns, and the customer's data download includes them.

## Not sure yet
- **Kafka in production.** It's only in `compose.scale.yaml` today. Refunds don't need it, but these emails, stats and
  catalogue updates do. Until it's live, the refund email is queued directly.
- **When to refund.** Assumed after inspection. On arrival is faster, but we carry the risk of damaged goods.
- **The policy.** Assumed 30 days from `delivered`, the customer pays return postage, and original shipping is refunded only
  for a full or faulty return. A lawyer must check this.
- **The start of the 30 days.** Staff set `delivered` by hand, so the date may be late or missing.
- **A reversed refund's credit note.** The accountant must say how to correct it. Until then, staff are alerted.
