# Cornerstore API

The endpoint by endpoint reference is generated from the code: open `/docs` on the running server,
or read `/openapi.json`. This file keeps what a machine format is bad at: why the API is this way.

- Everything lives under `/api/v1`. The old `/api` addresses redirect there for now.
- Names: plural nouns in addresses, camel case in JSON, prices in whole cents.
- Errors: one shape, `{ "error": { "code", "message", "fields" } }`. The codes are in `errors.md`.
- Lists: the catalogue pages by number, `{ items, total, page, pages }`.
  Reviews page by cursor, `{ items, nextCursor }`.
- Filters and sorts are an allow list, in `src/lib/listOptions.js`. Anything else is refused.
- Changes: add, don't change. A breaking change needs a new version. See `api-changes.md`.

## Accounts

- `POST /api/v1/auth/register` with `{ name, email, password }`: 201 and the public user. Same email again: 409 `EMAIL_TAKEN`.
- `POST /api/v1/auth/login` with `{ email, password }`: 200 and the public user. Any failure: 401 `BAD_CREDENTIALS`.
- Both are POST: a password never goes in an address.
- `/api/v1/me` and `/api/v1/me/addresses`: always the signed-in user, never an id in the address.
  `PATCH /me` changes the name only. Changing the email needs a confirmation link first (not built yet).

## Wishlist

Products a customer saves for later. Signed in only; always the signed-in customer's own list.

- `GET /api/v1/wishlist`: 200 and `{ items }`, newest first. Each item is a product in the catalogue's shape
  (`id, slug, name, price, onSale, image, imageAlt, category, description, inStock, stockLabel`). Inactive products are left out.
- `PUT /api/v1/wishlist/items/:productId`: saves it. 200 and the whole list. Saving twice keeps one.
  Unknown or inactive product: 404 `PRODUCT_NOT_FOUND`.
- `DELETE /api/v1/wishlist/items/:productId`: removes it. 200 and the whole list. Removing twice is fine.
- Signed out: 401 `NOT_SIGNED_IN`.

## Known gaps

- An unpaid order keeps its items off the shelf for good. Orders should expire after about 30 minutes and give the stock back:
  that needs a job on a timer (the queues section).
- Stripe calls `POST /api/v1/webhooks/stripe`. Only a verified `checkout.session.completed` marks an order paid; a repeat is skipped.
- At scale, the webhook should only store the event, and a background worker do the rest (the queues section).
