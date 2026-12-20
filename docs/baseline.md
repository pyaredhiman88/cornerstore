# Baseline: the store before any change (2026-12-20)

k6 in Docker, beside the store. API: 1 core, 512 MB. Database: 1 core, 1 GB. 20,000 products, 500,000 orders.
Each visitor opens something about once a second. Goal: P95 under 300 ms. Two runs each.

| Visitors | Requests a second | P95 | Failed | Database | API |
|---|---|---|---|---|---|
| 50 | 41 | about 20 ms | 0 | about 35 % | about 10 % |
| 100 | 80 | about 30 ms | 0 | about 60 % | about 18 % |
| 200 | 120 to 137 | about 1 second | 0 | 75 to 98 % | about 20 % |
