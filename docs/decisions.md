# Decisions

## 2026-12-10: Discount codes

### Context
Customers type a code at checkout and get a percentage off the cart. Scope: the database and the API (`apps/api`) only. No new packages, money in whole cents, the `{ error: { code, message, fields } }` shape, and no change for the web or mobile apps (every change is additive, per `docs/api-changes.md`). Codes come from the seed for now; there are no admin endpoints. Each customer may use a given code once, and the database enforces this.

How it works today:
- `getCart` (`src/services/cartService.js`), `reviewCart` (`src/services/checkoutService.js`) and `placeOrder` (`src/services/orderService.js`) each work out the money with `cartSubtotal` and `shippingFor` from `src/lib/money.js`.
- `placeOrder` compares the client's `expectedTotal` with its own total, then stores `orders.total_cents` and a copy of each line in `order_items`.
- `startPayment` (`src/services/paymentService.js`) treats `totalCents - subtotal` as shipping, and so does `toPublicOrder`.
- The webhook checks that `session.amount_total === order.totalCents`.

### Decisions (settled)
- The discount is a percentage of the **items subtotal only**, never of shipping. `discount = Math.floor(subtotal * percent / 100)`: integer maths, rounded down, whole cents.
- Free shipping is judged on the subtotal **before** the discount: `shipping = shippingFor(subtotal)`.
- `total = max(0, subtotal - discount) + shipping`. `percent` is limited to 1–100 (Zod and a CHECK constraint), and the clamp stays as a guard.
- The applied code is kept on the server, one row per customer. Applying a second code is an upsert, so it **replaces** the first.
- The order keeps a **snapshot**: the code text, the percent and the discount in cents, stored on `orders`. No total depends on a foreign key, so a later edit to the code never touches a placed or paid order.
- **Once per customer:** a unique constraint on `orders(user_id, discount_code)`. PostgreSQL allows any number of NULLs in a unique index, so orders without a code are unaffected. The service also checks first, so the customer gets a clear error instead of a crash.
- Codes are matched without regard to case: trimmed, and stored in upper case.
- A switched-off code answers the same as an unknown one: 404 `DISCOUNT_NOT_FOUND`.
- A code that goes bad while it sits in the cart stays there with a `problem`. It takes nothing off, and `POST /orders` refuses it.
- Payment uses a one-off Stripe coupon. Applying a code needs sign-in, because the routes sit behind `requireUser`.

### Schema change (approved)
New migration through `npx prisma migrate dev --name add_discount_codes`. No committed migration is edited.

```prisma
// A code a customer types at checkout: a whole-number percentage off the items
model DiscountCode {
  id        Int       @id @default(autoincrement())
  code      String    @unique              // stored upper case
  percent   Int                            // 1..100
  isActive  Boolean   @default(true) @map("is_active")
  expiresAt DateTime? @map("expires_at") @db.Timestamptz(6)   // null = never expires
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  carts     CartDiscount[]
  @@map("discount_codes")
}

// The code a customer has applied to their cart: one row per customer, so a second code replaces the first
model CartDiscount {
  userId         Int          @id @map("user_id")
  discountCodeId Int          @map("discount_code_id")
  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  discountCode   DiscountCode @relation(fields: [discountCodeId], references: [id], onDelete: Cascade)
  @@map("cart_discounts")
}
```
- `User` gets `cartDiscount CartDiscount?`.
- `Order` gets three snapshot columns:
  - `discountCode String? @map("discount_code")`
  - `discountPercent Int? @map("discount_percent")`
  - `discountCents Int @default(0) @map("discount_cents")`
- `Order` also gets `@@unique([userId, discountCode])`, which makes each code usable once per customer.
- Before the migration is applied, add these to its SQL by hand (the migration is new and not yet committed):
  - `CHECK (percent BETWEEN 1 AND 100)` on `discount_codes`
  - `CHECK (discount_cents >= 0)` on `orders`

### Files

**Create**
- `src/schemas/discountSchemas.js`: `applyDiscountSchema`, `{ code }`, trimmed, 1–32 characters of `[A-Za-z0-9_-]`, changed to upper case.
- `src/services/discountService.js`:
  - `findUsableCode(db, userId, code)`, checked in this order:
    1. missing or inactive: 404 `DISCOUNT_NOT_FOUND`
    2. `expiresAt <= now()`: 400 `DISCOUNT_EXPIRED`
    3. an order already exists with `{ userId, discountCode: code }`: 409 `DISCOUNT_ALREADY_USED`
  - `applyCode(userId, code)`: `findUsableCode`, then upsert `cart_discounts`, then return `getCart`.
  - `removeCode(userId)`: `deleteMany({ where: { userId } })`, then return `getCart`.
  - `cartDiscountFor(db, userId)`: returns `{ code, percent, problem } | null`. `problem` is one of "Expired", "No longer valid" or "Already used". It takes `db` so `placeOrder` can pass `tx`.

**Change**
- `src/lib/money.js`: add `discountFor(subtotal, percent)`, which floors. Add `orderTotal(subtotal, discount)`, which returns `Math.max(0, subtotal - discount) + shippingFor(subtotal)`. This keeps the maths in one place.
- `src/services/cartService.js`: `getCart` returns a new `discount` field, `{ code, percent, amount, problem } | null`. `total` now uses `orderTotal`. When there is a problem, `amount` is 0.
- `src/services/checkoutService.js`: `reviewCart` returns the same `discount` field and total. `canCheckout` is false when the discount has a problem.
- `src/services/orderService.js`:
  - `placeOrder`: inside the transaction, read the cart's discount with `tx` and run `findUsableCode` (404, 400 or 409; the cart and its code are left as they are). Then compute `orderTotal`, compare it with `expectedTotal` (409 `PRICE_CHANGED` if they differ), write the snapshot columns, and delete the `cart_discounts` row along with the cart items.
  - Two orders placed at the same moment get past the check together. The unique index stops the second, and its Prisma `P2002` error on `tx.order.create` is caught and rethrown as 409 `DISCOUNT_ALREADY_USED`. The transaction then rolls back the stock it took.
  - `toPublicOrder`: add `discount` (`o.discountCents`) and `discountCode`. Work out shipping as `total - subtotal + discount`.
- `src/services/paymentService.js`:
  - shipping becomes `totalCents - subtotal + discountCents`
  - when `discountCents > 0`, create a coupon with `stripe.coupons.create({ amount_off: discountCents, currency: "usd", duration: "once" })` and pass `discounts: [{ coupon: coupon.id }]` to the session
  - the sanity check becomes `sent - discountCents === totalCents`
  - the webhook's `amount_total` check works without change
- `src/routes/cartRoutes.js`: add `PUT /discount` with `validate(applyDiscountSchema)`, and `DELETE /discount`. Both are behind the router's existing `requireUser`.
- `src/services/adminOrderService.js`: no code change. It gets `discount` from `toPublicOrder`.
- `prisma/seed.js`: add these codes:
  - `WELCOME10`: 10%
  - `HALF`: 50%
  - `OLD20`: 20%, already expired
  - `OFF15`: 15%, switched off
- `src/docs/openapi.js`: add the two endpoints and the new fields.
- `docs/errors.md`, `docs/api.md` (a "Discount codes" section) and `docs/api-changes.md` (a 2026-12-xx entry).
- `src/graphql/resolvers.js`: check whether it shows cart or order totals. If it does, add `discount` there too.

### Endpoints

| Endpoint | Body | Success | Errors |
| --- | --- | --- | --- |
| `PUT /api/v1/cart/discount` | `{ code }` | 200, the whole cart with `discount` | 401 `NOT_SIGNED_IN`, 422 `VALIDATION_FAILED`, 404 `DISCOUNT_NOT_FOUND` (unknown or switched off), 400 `DISCOUNT_EXPIRED`, 409 `DISCOUNT_ALREADY_USED` |
| `DELETE /api/v1/cart/discount` | none | 200, the whole cart. Removing twice is fine | 401 |
| `GET /api/v1/cart` | none | gains `discount`, and `total` includes it | as before |
| `GET /api/v1/checkout` | none | gains `discount`, and `canCheckout` is false if the code has a problem | as before (400 `CART_EMPTY`) |
| `POST /api/v1/orders` | unchanged `{ addressId, expectedTotal }` | 201, `total` after the discount | as before, plus 404 `DISCOUNT_NOT_FOUND`, 400 `DISCOUNT_EXPIRED`, 409 `DISCOUNT_ALREADY_USED`, and 409 `PRICE_CHANGED` if the percent changed |
| `GET /api/v1/orders/:id`, `GET /api/v1/admin/orders/:id` | none | gain `discount` and `discountCode` from the snapshot | as before |
| `POST /api/v1/orders/:id/pay` | none | Stripe charges `totalCents`, with the discount as a coupon | as before |

New error codes for `docs/errors.md`:
- `DISCOUNT_NOT_FOUND` (404)
- `DISCOUNT_EXPIRED` (400)
- `DISCOUNT_ALREADY_USED` (409)

The web and mobile apps never apply a code, so `discount` is null for them, their `expectedTotal` still matches, and every new field is additive.

### Acceptance criteria and how each is met
1. **A valid code reduces the total by its percentage, in whole cents.** `discountFor` floors `subtotal * percent / 100`, and `orderTotal` subtracts it from the subtotal (shipping is not discounted).
2. **An expired code gives 400, an unknown one 404.** `findUsableCode` returns 400 `DISCOUNT_EXPIRED` or 404 `DISCOUNT_NOT_FOUND`, a switched-off code included. It runs on `PUT /cart/discount` and again in `placeOrder`.
3. **A second code replaces the first.** `cart_discounts` has `user_id` as its primary key, and applying a code is an upsert.
4. **The total never goes below zero.** `percent` is limited to 1–100 by Zod and by a CHECK constraint, and `orderTotal` clamps at zero.
5. **A paid order keeps the discount it was charged.** `placeOrder` writes the snapshot columns once. Payment, the webhook and `toPublicOrder` read only those columns, never `discount_codes`.
6. **Each customer uses a code once (new).** The unique constraint on `orders(user_id, discount_code)` enforces it in the database. The service checks first and returns 409 `DISCOUNT_ALREADY_USED`, and a race that reaches the constraint is mapped to the same error.

### Verification
The repo has no test runner, and adding one would mean a new package. So the checks are curl plus `node -e`:
1. `npx prisma migrate dev --name add_discount_codes`, then seed and `npm run dev`. Per the memory note, set `PGOPTIONS="-c timezone=UTC"` so the `expires_at` checks aren't skewed.
2. `node -e` on `discountFor` and `orderTotal` for edge cases: subtotal 0, 1 and odd cents; percent 1, 99 and 100; and subtotals either side of 5000 to check shipping.
3. Sign in as a customer with items in the cart:
   - `PUT /cart/discount {code:"welcome10"}`: 200, the right `amount` and `total`
   - `OLD20`: 400. `NOPE`: 404. `OFF15`: 404. An empty code: 422.
   - Apply `WELCOME10`, then `HALF`: `GET /cart` shows only `HALF`.
4. Place an order with the discounted `expectedTotal`: 201. The snapshot columns are set, and `cart_discounts` is empty.
   - Refill the cart, apply `HALF` again: 409 `DISCOUNT_ALREADY_USED`.
   - Insert a `cart_discounts` row by SQL to get past the check, then place the order: 409 from the constraint, and the stock is unchanged.
5. Pay with a Stripe test card: `amount_total === total_cents`, and the order becomes paid. Then change `HALF`'s percent, or expire it, by SQL: `GET /orders/:id` is unchanged.
6. Apply a code, expire it by SQL, then `GET /checkout` shows the `problem` and `canCheckout: false`. `POST /orders` gives 400, and the cart is untouched.
7. Run the web app unchanged: checkout without a code still works.

### Open questions
1. **A cancelled order uses up the code.** The unique constraint covers every order, cancelled ones and unpaid ones that are never paid included. Freeing the code on cancel would need either a partial unique index (`WHERE status <> 'cancelled'`), which Prisma's schema can't express and which would have to live in raw SQL, or clearing the snapshot on cancel. The plan keeps the simple full constraint unless you say otherwise.
2. **Status for "already used":** the plan uses 409 `DISCOUNT_ALREADY_USED`. Is that the code you want?
3. **GraphQL:** if the resolvers show order or cart totals, should they get `discount` in this change, or later?
