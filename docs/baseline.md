# Baseline: the store before any change (2026-12-20)

k6 in Docker, beside the store. API: 1 core, 512 MB. Database: 1 core, 1 GB. 20,000 products, 500,000 orders.
Each visitor opens something about once a second. Goal: P95 under 300 ms. Two runs each.

| Visitors | Requests a second | P95 | Failed | Database | API |
|---|---|---|---|---|---|
| 100 | 81 | about 6 ms | 0 | about 20 % | about 7 % |
| 300 | 240 | about 7 ms | 0 | about 75 % | about 17 % |
| 600 | 300 | about 1.3 seconds | 0 | about 86 %, with peaks at 100 % | about 23 % |
