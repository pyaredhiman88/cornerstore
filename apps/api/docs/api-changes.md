# API changes

Our rules:
- We add, we don't change. New endpoints, fields and optional parameters are safe.
- A breaking change needs a new version: removing or renaming a field, changing its type
  or meaning, a new required parameter, a different status or error code.
- An old version gets a retirement date, announced in advance, and a `Deprecation` header.
- Every change to the API is listed here, newest first.

## 2026-12-14
- `GET /orders/export.csv`: every one of the signed-in customer's orders as a CSV download,
  one row per order line, oldest first. Money in dollars (`45.00`), not cents: it's for spreadsheets.
  At most 10 exports per account in 15 minutes; past that, `429 TOO_MANY_EXPORTS`.

## 2026-11-28
- `GET /products/:id/page`: the product, its review `count` and `averageRating`, and the
  newest reviews (`limit`, default 20, at most 50) with a `nextCursor` for
  `/products/:id/reviews`.

## 2026-11-27
- All routes moved under `/api/v1`. The old `/api/...` addresses answer `308` to the same
  address under `/api/v1`, with a `Deprecation` header. They go after the next section.
- Request logs record the `X-App-Version` header (`unknown` when an app doesn't send one).

## 2026-11-26
- Product list: filters `category`, `onSale`, `minPrice`, `maxPrice`, `q`, and `sort=field`
  or `sort=-field`. Unknown filters and sorts are refused. `search` and `order` are gone.
- Reviews: pages by cursor, `{ items, nextCursor }`.
- Every error has one shape, `{ "error": { "code", "message", "fields" } }`.
  The codes are in `docs/errors.md`.
