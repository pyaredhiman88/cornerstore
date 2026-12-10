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

## Discount codes

A customer can put one discount code on their cart. It takes a whole-number percentage off the items subtotal,
never off shipping, rounded down to whole cents. Free shipping is judged on the subtotal before the discount.
Signed in only; always the signed-in customer's own cart. Both endpoints answer with the whole cart, the same shape as `GET /api/v1/cart`.

The cart's `discount` is `null` when no code is applied. Otherwise it is `{ code, percent, problem, amount }`.
A code that goes bad after it was applied (switched off or expired) stays on the cart
with `problem` set to `"No longer valid"` or `"Expired"`, and `amount` 0. Otherwise `problem` is `null`.

### `PUT /api/v1/cart/discount`

Applies a discount code to the cart, replacing any code already on it.

**Inputs**

- Body: `{ "code": "SUMMER10" }`. `code` is text, 1 to 32 characters, only letters, digits, `-` and `_`.
  Spaces around it are trimmed, and case doesn't matter: `" summer10 "` applies `SUMMER10`.
- Sign in: the session cookie, or `Authorization: Bearer <token>`.

**Success**: 200 and the cart.

```json
{
  "items": [
    { "productId": 15, "name": "Canvas Tote 9", "price": 6396, "quantity": 1, "lineTotal": 6396 }
  ],
  "subtotal": 6396,
  "shipping": 0,
  "discount": { "code": "WELCOME10", "percent": 10, "problem": null, "amount": 639 },
  "total": 5757
}
```

Applying the same code twice gives the same cart. A code can be applied to an empty cart; it takes 0 off until there are items.

**Errors**

| status | body | when |
| --- | --- | --- |
| 401 | `{ "error": { "code": "NOT_SIGNED_IN", "message": "Please sign in" } }` | no token |
| 401 | `{ "error": { "code": "NOT_SIGNED_IN", "message": "Please sign in again" } }` | a forged or expired token |
| 400 | `{ "error": { "code": "INVALID_JSON", "message": "Invalid JSON" } }` | the body is not valid JSON |
| 422 | `{ "error": { "code": "VALIDATION_FAILED", "message": "Some fields are not valid", "fields": { "code": ["Code must be text"] } } }` | `code` is missing or not a string |
| 422 | `{ "error": { "code": "VALIDATION_FAILED", "message": "Some fields are not valid", "fields": { "code": ["Enter a code", "Only letters, digits, - and _"] } } }` | `code` is empty or only spaces |
| 422 | `{ "error": { "code": "VALIDATION_FAILED", "message": "Some fields are not valid", "fields": { "code": ["At most 32 characters"] } } }` | `code` is longer than 32 characters after trimming |
| 422 | `{ "error": { "code": "VALIDATION_FAILED", "message": "Some fields are not valid", "fields": { "code": ["Only letters, digits, - and _"] } } }` | `code` has any other character, such as a space inside it |
| 404 | `{ "error": { "code": "DISCOUNT_NOT_FOUND", "message": "No such discount code" } }` | no such code, or it is switched off. The two answer the same, so nobody can find out which codes exist |
| 400 | `{ "error": { "code": "DISCOUNT_EXPIRED", "message": "This discount code has expired" } }` | the code's expiry time has passed |

The checks run in that order, so a code that is both expired and switched off answers 404. On any error the cart keeps the code it had.

### `DELETE /api/v1/cart/discount`

Removes the discount code from the cart.

**Inputs**

- No body and no parameters.
- Sign in: the session cookie, or `Authorization: Bearer <token>`.

**Success**: 200 and the cart, with `discount` `null`. Removing when there is no code is fine and gives the same answer.

```json
{
  "items": [
    { "productId": 15, "name": "Canvas Tote 9", "price": 6396, "quantity": 1, "lineTotal": 6396 }
  ],
  "subtotal": 6396,
  "shipping": 0,
  "discount": null,
  "total": 6396
}
```

**Errors**

| status | body | when |
| --- | --- | --- |
| 401 | `{ "error": { "code": "NOT_SIGNED_IN", "message": "Please sign in" } }` | no token |
| 401 | `{ "error": { "code": "NOT_SIGNED_IN", "message": "Please sign in again" } }` | a forged or expired token |

## Known gaps

- An unpaid order keeps its items off the shelf for good. Orders should expire after about 30 minutes and give the stock back:
  that needs a job on a timer (the queues section).
- Stripe calls `POST /api/v1/webhooks/stripe`. Only a verified `checkout.session.completed` marks an order paid; a repeat is skipped.
- At scale, the webhook should only store the event, and a background worker do the rest (the queues section).
