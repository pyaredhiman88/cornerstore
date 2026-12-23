# Scaling part 2: what we measured (Section 26, December 2026)

One laptop (10 cores, 14 GB, Docker in a VM), k6 inside the same Docker network as the store. Our numbers, our machine:
the shape matters more than the exact values.

## The database (load/shop-day.js, 3,200 users, 6 API copies)

| | Requests a second | P95 | Primary busy (seconds per second) | Cart P95 | My orders P95 |
|---|---|---|---|---|---|
| One database | 2,260 | 840 ms | 2.34 | 1.96 s | 1.45 s |
| With a read replica | 2,620 | 27 ms | 1.25 | 0.19 s | 0.15 s |

The cart and my orders still read the primary: they got faster because the primary stopped answering the catalogue.

## Connections (12 copies, pool 10 each)

| | Failed requests | Real connections | Waiting at the peak |
|---|---|---|---|
| Straight to PostgreSQL | 14,079 of 234,109 ("sorry, too many clients already") | up to 100 | - |
| Through PgBouncer | 0 | about 20 per database | 40-57 clients |

## Search (load/search.js, 600 users, 20,000 products)

| | P95 | Cost |
|---|---|---|
| PostgreSQL (name contains) | 3.45 ms | already running; finds no typos, plurals or descriptions |
| OpenSearch | 6.3 ms | ~1.1 GB of memory, ~75 % of a core; finds all four |

## Autoscaling (Kubernetes on the laptop, 1,200 users climbing over four minutes)

2 -> 3 -> 6 -> 7 -> 8 copies, new pods ready about 11 s after the decision; 436,548 requests, none failed, no restarts.
Back to 2 about five minutes after the load ended.

## Flash sale (load/flash-sale.js: 100 mugs, 5,000 buyers, 100 everyday shoppers, 6 API copies)

| | Ten seconds, no doorman | One second, no doorman | One second, doorman (src/lib/saleGate.js) |
|---|---|---|---|
| Mugs sold / left / below zero | 100 / 0 / none | 100 / 0 / none | 100 / 0 / none |
| Told "sold out", median | 10 ms | 4.71 s | 636 ms |
| Told "sold out", P95 | 237 ms | 5.06 s | 842 ms |
| No answer / server errors | 0 / 0 | 828 / 72 | 0 / 0 |
| Database CPU, peak | - | 98 % | 54 % |
| Everyday order P95 | under 300 ms | 236 ms | 167 ms |

Twelve copies instead of six, doorman on: 644 ms median, no better (the same 10 cores).
After the doorman run the counter read -5: Redis answers later than 50 ms count as "away", so the order went to the
database while Redis had already taken the place. Safe direction; compare the counter with the stock after every sale.
