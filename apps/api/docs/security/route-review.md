# Route review

Four questions for every route:

1. Who is allowed to call it? Anyone, a signed-in customer, or an admin.
2. What can they send, and is every piece checked? The body, the path and the query.
3. Whose data does it touch, and does the query check it belongs to the caller?
4. What happens if it's sent twice, or a thousand times?

| Route | Who | Input checked | Owner checked | Repeat safe |
| --- | --- | --- | --- | --- |
| POST /api/v1/webhooks/stripe | | | | |
| GET /api/v1/products/ | anyone | query: limit capped at 50, sort from a list | not needed | yes |
| GET /api/v1/products/slug/:slug | | | | |
| GET /api/v1/products/:id | | | | |
| GET /api/v1/products/:id/stock/events | | | | |
| GET /api/v1/products/:id/page | | | | |
| GET /api/v1/products/:id/reviews | | | | |
| POST /api/v1/products/:id/reviews | | | | |
| GET /api/v1/categories/ | | | | |
| GET /api/v1/categories/:slug/products | | | | |
| GET /api/v1/orders/ | | | | |
| GET /api/v1/orders/:id | | | | |
| GET /api/v1/orders/:id/events | | | | |
| POST /api/v1/orders/ | | | | |
| POST /api/v1/orders/:id/pay | | | | |
| POST /api/v1/orders/:id/cancel | | | | |
| POST /api/v1/orders/:id/reorder | | | | |
| POST /api/v1/auth/register | | | | |
| POST /api/v1/auth/login | | | | |
| POST /api/v1/auth/logout | | | | |
| GET /api/v1/auth/verify-email | | | | |
| GET /api/v1/auth/google/ | | | | |
| GET /api/v1/auth/google/callback | | | | |
| POST /api/v1/auth/google/app | | | | |
| POST /api/v1/auth/passkeys/register/options | | | | |
| POST /api/v1/auth/passkeys/register/verify | | | | |
| POST /api/v1/auth/passkeys/signin/options | | | | |
| POST /api/v1/auth/passkeys/signin/verify | | | | |
| POST /api/v1/auth/two-step/setup | | | | |
| POST /api/v1/auth/two-step/enable | | | | |
| POST /api/v1/auth/two-step/disable | | | | |
| POST /api/v1/auth/two-step/verify | | | | |
| POST /api/v1/auth/two-step/recover | | | | |
| POST /api/v1/auth/two-step/recovery-codes | | | | |
| POST /api/v1/auth/link/ | | | | |
| GET /api/v1/auth/link/:token | | | | |
| GET /api/v1/me/ | | | | |
| PATCH /api/v1/me/ | | | | |
| GET /api/v1/me/addresses | | | | |
| POST /api/v1/me/addresses | | | | |
| PATCH /api/v1/me/addresses/:id | customer | body: schema, strict; id: checkId | yes, inside the query | yes |
| DELETE /api/v1/me/addresses/:id | | | | |
| GET /api/v1/me/security | | | | |
| DELETE /api/v1/me/identities/google | | | | |
| GET /api/v1/me/passkeys | | | | |
| PATCH /api/v1/me/passkeys/:id | | | | |
| DELETE /api/v1/me/passkeys/:id | | | | |
| POST /api/v1/me/devices | | | | |
| DELETE /api/v1/me/devices/:token | | | | |
| GET /api/v1/me/notifications | | | | |
| PATCH /api/v1/me/notifications | | | | |
| GET /api/v1/cart/ | | | | |
| PUT /api/v1/cart/items/:productId | | | | |
| DELETE /api/v1/cart/items/:productId | | | | |
| DELETE /api/v1/cart/ | | | | |
| PUT /api/v1/cart/discount | | | | |
| DELETE /api/v1/cart/discount | | | | |
| POST /api/v1/cart/merge | | | | |
| GET /api/v1/wishlist/ | | | | |
| PUT /api/v1/wishlist/items/:productId | | | | |
| DELETE /api/v1/wishlist/items/:productId | | | | |
| GET /api/v1/stock-alerts/:productId | | | | |
| PUT /api/v1/stock-alerts/:productId | | | | |
| DELETE /api/v1/stock-alerts/:productId | | | | |
| GET /api/v1/checkout/ | | | | |
| POST /api/v1/vitals/ | | | | |
| GET /api/v1/admin/products/export | | | | |
| GET /api/v1/admin/products | | | | |
| POST /api/v1/admin/products | admin | body: schema, strict; price above zero, and a CHECK | not needed | no: each one makes a product |
| GET /api/v1/admin/products/:id | | | | |
| GET /api/v1/admin/summary | | | | |
| PATCH /api/v1/admin/products/:id | | | | |
| GET /api/v1/admin/categories | | | | |
| POST /api/v1/admin/categories | | | | |
| PATCH /api/v1/admin/categories/:id | | | | |
| DELETE /api/v1/admin/categories/:id | | | | |
| POST /api/v1/admin/products/:id/image | | | | |
| GET /api/v1/admin/orders | | | | |
| GET /api/v1/admin/orders/:id | | | | |
| POST /api/v1/admin/orders/:id/status | | | | |
| POST /api/v1/admin/products/:id/stock | | | | |
| GET /api/v1/admin/products/:id/movements | | | | |
| GET /api/v1/admin/low-stock | | | | |
| POST /api/v1/realtime/ticket | | | | |
