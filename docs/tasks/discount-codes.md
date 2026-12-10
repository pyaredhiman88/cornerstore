# Discount codes: the remaining work, as agent tasks

## Decisions (made by the user, 2026-12-10)
1. **A cancelled order still uses up its code.** The full unique constraint on `orders(user_id, discount_code)` stays as committed. This closes open question 1 in `docs/decisions.md`. There is no schema change, and nothing frees a code when an order is cancelled.
2. **Only the web app (`apps/web`) gets the front end.** The mobile app and the storefront are not changed. They never apply a code. A code applied on the web still counts in the mobile app's `GET /checkout` total, so its `expectedTotal` still matches.

Task 4 records both decisions in `docs/decisions.md`, and also notes that GraphQL has no cart or order types, which answers open question 3.

## Context
The design is settled in `docs/decisions.md` (2026-12-10). The git log on `discount-api` shows what is done:
- the schema, the migration and the seed (`2ead476`)
- `discountFor` and `orderTotal` in `src/lib/money.js`, with tests in `test/money.test.js` (run with `npm test`, which is `node --test`) (`9eea1b4`, `b5e9fb8`)
- applying and removing a code: `PUT`/`DELETE /cart/discount`, `discountService.js`, and `getCart` returning `discount` (`5201064`)
- the "Discount codes" section of `docs/api.md` (`22da23e`)

Reading the code turned up these gaps, which the tasks cover:
- **`reviewCart` was never changed.** `GET /checkout` still returns `subtotal + shipping`, with no `discount`. The web page sends `review.total` as `expectedTotal`, so an order with a code would fail with `PRICE_CHANGED`.
- **The docs are only partly done:**
  - `api.md` covers only the two cart endpoints.
  - Its `PUT` table is missing 409 `DISCOUNT_ALREADY_USED`, and its `problem` list is missing `"Already used"`.
  - `errors.md`, `api-changes.md` and `src/docs/openapi.js` have nothing on discounts.
- **The web app shows the server's total with no discount line** (`useCartTotals` passes `server.total` through). Once a code is applied, the totals drop with nothing on screen to explain why.

Rules every task follows (from CLAUDE.md):
- Money is whole cents. Use `discountFor` and `orderTotal`, and never write new maths.
- Errors are `HttpError`.
- ES modules only.
- Scope every query to `req.user.id`.
- No new package, no schema change and no migration change unless the user approves first.
- Delete no data, except rows that the verification steps create in the local dev DB.

Running things locally (from the memory notes):
- Start the API with `cd apps/api && PGOPTIONS="-c timezone=UTC" npm run dev`. It boots without the Firebase secret.
- Use the same `PGOPTIONS` for `psql` checks on `expires_at`.
- Seeded codes:
  - `WELCOME10`: 10%
  - `HALF`: 50%
  - `OLD20`: expired
  - `OFF15`: switched off

The tasks run in this order. Each one ends in a state that can be checked before the next starts.

---

## Task 1: The checkout review counts the code (`GET /checkout`)
**Goal:** `reviewCart` returns the same `discount` and `total` as `getCart`. `canCheckout` is false when the code has a problem.

**May change:**
- `apps/api/src/services/checkoutService.js`
- `apps/api/test/money.test.js`, only to add `orderTotal` tests

**Must not change:**
- `money.js`
- `discountService.js`
- `cartService.js`
- routes
- the schema and migrations

**Do:**
- Reuse `cartDiscountFor(prisma, userId)`, `discountFor` and `orderTotal`.
- Build `discount` exactly as `getCart` does (`cartService.js:18-20`), so `amount` is 0 when there is a `problem`.
- `canCheckout = lines.every(no problem) && !discount?.problem`.

**Acceptance:**
- With no code, the response is unchanged apart from the added `discount: null`.
- With `WELCOME10` on a 6396 cart, `discount.amount` is 639 and `total` is 5757.
- With the code expired by SQL after it was applied:
  - `problem` is `"Expired"` and `amount` is 0
  - `canCheckout` is false
  - the total has no discount
- `GET /checkout` and `GET /cart` agree on `total`.

**Verify:**
- `npm test`, with new `orderTotal` cases:
  - subtotal 0
  - a subtotal over 5000 that a discount takes below 5000 (shipping stays free)
  - 100% off
- curl as a signed-in customer:
  - `PUT /cart/discount`, then `GET /checkout`, then `GET /cart`
  - expire `WELCOME10` by SQL, then `GET /checkout`
  - restore the row

**Follow-ups** (from the review of Task 1, left out because Task 1 could not touch these files):
- One helper in `discountService.js` that builds the cart's `discount` (`amount` is 0 when there is a `problem`). `getCart` and `reviewCart` both call it, instead of each building `discount` in its own copy of the same two lines.
- A test that a code with a `problem` blocks checkout: `reviewCart` returns `canCheckout: false`, `amount` 0, and a total with no discount.

---

## Task 1b: Dates read in the wrong time zone (`src/db.js`)
**Goal:** the API reads dates as the same instant whatever time zone the database is in. Today, when the database isn't in UTC, an expired code still counts at checkout.

**May change:**
- `apps/api/src/db.js`
- a new test file in `apps/api/test/`

**Must not change:**
- `discountService.js`: its `expiresAt <= new Date()` check is right once dates are read correctly
- the schema and migrations
- `package.json` (no new package)
- `.env`

**Do:**
- Write the test first, and watch it fail on the current `db.js`:
  - connect with a session time zone at least two hours away from UTC (`PGOPTIONS="-c timezone=..."`). Try one zone ahead of UTC and one behind.
  - put a code that expired an hour ago in a test customer's cart
  - check that `cartDiscountFor` gives `problem: "Expired"`, and that `findUsableCode` throws 400 `DISCOUNT_EXPIRED`
  - check that a date written through Prisma reads back as the same instant
  - delete only the rows the test created
- The test reads `DATABASE_URL` from the environment. When it's missing, the test skips with a message, so `npm test` still runs without a database.
- Fix it in `db.js`, so `pool` and the Prisma adapter both read dates the same way. Don't change code that queries the database.
- Find the cause before you fix it, and write it in the commit message.

**Acceptance:**
- The new test fails on the old `db.js` and passes after the fix.
- With the API started in a non-UTC session zone and without `PGOPTIONS="-c timezone=UTC"`:
  - a code expired by SQL after it was applied gives `"Expired"`, `amount` 0 and `canCheckout: false` on `GET /checkout`
  - `PUT /cart/discount` with an expired code answers 400 `DISCOUNT_EXPIRED`
- Other dates read the same instants as they do under UTC: sign-in link expiry, and order and account `createdAt` in responses.
- `npm test` passes.

**Verify:**
- Run the new test with `node --env-file=.env --test test/<file>`: once with the fix stashed (it fails), then with it (it passes).
- Start the API with `PGOPTIONS="-c timezone=Asia/Kolkata" npm run dev`, then use curl as a signed-in customer:
  - `PUT /cart/discount` with `WELCOME10`
  - expire `WELCOME10` by SQL, then `GET /checkout` and `GET /cart`
  - restore the row

---

## Task 2: Placing an order with a code (`POST /orders`, order reads)
**Goal:** `placeOrder` charges the discounted total, saves the snapshot and uses up the code. Order reads show the discount.

**May change:**
- `apps/api/src/services/orderService.js`, only `placeOrder` and `toPublicOrder`

**Must not change:**
- the schema and migrations
- `discountService.js` (if you find a bug there, stop and report it)
- `adminOrderService.js`
- `cancelOrder`, which keeps the code used up (Decision 1)
- `listMyOrders`
- the shape of the `placeOrder` response

**Do** (per the `orderService.js` part of `decisions.md`):
- Inside the transaction:
  1. Read the cart's code with `tx`.
  2. Run `findUsableCode(tx, userId, code)`.
  3. Compute `discountFor` and then `orderTotal`.
  4. Compare the result with `expectedTotal`. If they differ, answer 409 `PRICE_CHANGED`.
  5. Write `discountCode`, `discountPercent` and `discountCents`.
  6. Delete the `cart_discounts` row with `tx`.
- Catch Prisma `P2002` on `tx.order.create` and turn it into 409 `DISCOUNT_ALREADY_USED`. Rethrow every other error.
- `toPublicOrder`:
  - add `discount` and `discountCode`
  - shipping becomes `total - subtotal + discount`

**Acceptance:**
- Without a code, behaviour is the same as before.
- With `HALF` and the discounted `expectedTotal`:
  - the answer is 201
  - the snapshot columns are set
  - `cart_discounts` is empty for this user
- With the undiscounted `expectedTotal`:
  - the answer is 409 `PRICE_CHANGED`
  - nothing is written
  - the stock is unchanged
- With an expired or switched-off code on the cart, the answer is 400 or 404, and the cart, the code and the stock are untouched.
- Using `HALF` again gives 409 `DISCOUNT_ALREADY_USED`, both from `PUT /cart/discount` and from `POST /orders`.
- After cancelling that order, `HALF` still gives 409 (Decision 1).
- **The race:** two `POST /orders` at the same moment with a fresh code, in the style of `practice/race.js`:
  - exactly one succeeds
  - the other gets 409 `DISCOUNT_ALREADY_USED`, not 500
  - the stock is decremented once
- `GET /orders/:id` and `GET /admin/orders/:id` show `discount`, `discountCode` and the correct `shipping`.
- Changing `HALF`'s percent by SQL afterwards leaves the order unchanged.

**Verify:**
- the curl steps above
- `psql` on `orders`, `cart_discounts` and `products.stock`
- `npm test`

---

## Task 3: Payment with a code (`POST /orders/:id/pay`)
**Goal:** the Stripe session charges exactly `totalCents`, with the discount as a one-off coupon.

**May change:**
- `apps/api/src/services/paymentService.js`, only `startPayment`

**Must not change:**
- `webhookService.js`, whose `amount_total === totalCents` check must keep working as it is
- `lib/stripe.js`
- `.env`

**Do:**
- Shipping becomes `totalCents - subtotal + discountCents`.
- When `discountCents > 0`:
  - create the coupon with `stripe.coupons.create({ amount_off: discountCents, currency: "usd", duration: "once" })`
  - pass `discounts: [{ coupon: coupon.id }]` to the session
- The sanity check becomes `sent - discountCents === totalCents`.
- A total of 0 (a 100% code with free shipping) needs checking. Find out how Stripe Checkout handles a session that comes to zero, report what you find, and don't invent handling for it. No seeded code reaches this case.

**Acceptance:**
- An order with no code creates the same session as before.
- An order with `WELCOME10` or `HALF` gets a session with:
  - `amount_total === orders.total_cents`
  - `total_details.amount_discount === discount_cents`
- The `payments` row's `amount_cents` equals `total_cents`.

**Verify:**
- Use Stripe test mode keys from `.env`.
- Call `POST /orders/:id/pay`, then retrieve the session through the Stripe API (`practice/stripe-check.js` style) and compare its amounts. Do this for:
  - one order under 5000 that pays shipping
  - one order over 5000 with free shipping
- Paying with a card is left for Task 8.

---

## Task 4: The API docs and decisions catch up
**Goal:** the docs describe the API as it now behaves, before the front-end tasks read them.

**May change:**
- `apps/api/docs/api.md`
- `apps/api/docs/errors.md`
- `apps/api/docs/api-changes.md`
- `apps/api/src/docs/openapi.js`
- `docs/decisions.md`

**Must not change:** any code under `src/` apart from `openapi.js`.

**Do:**
- `api.md`:
  - add 409 `DISCOUNT_ALREADY_USED` to the `PUT` table
  - add `"Already used"` to the `problem` values
  - describe `GET /checkout`'s `discount` and `canCheckout`
  - list the new `POST /orders` errors
  - describe `discount` and `discountCode` on order reads
- `errors.md`: the three new codes.
- `api-changes.md`: a dated entry, newest first, with additive changes only.
- `openapi.js`: the two endpoints and the new fields.
- `decisions.md`: add the two decisions above, and answer open question 3 (GraphQL has no cart or order types).
- Every example comes from a real response captured in Tasks 1–3.

**Acceptance:**
- Every status and error code from Tasks 1–3 is documented.
- The API reference page shows the discount endpoints.

**Verify:** with `npm run dev`, open the reference page and compare each documented example with a live curl.

---

## Task 5: A code box at checkout (web)
**Goal:** on the checkout page, a signed-in customer types a code, applies it, and sees an error if it's refused.

**May change:**
- `apps/web/src/pages/CheckoutPage.tsx`
- `apps/web/src/stores/cartStore.ts`:
  - add `discount` to `ServerCart`
  - add `applyCode(code)` and `removeCode()`, which call `PUT`/`DELETE /cart/discount` and set `server`
- a new `apps/web/src/components/DiscountCodeForm.tsx`

**Must not change:**
- `apps/api`
- `apps/mobile` and `apps/storefront` (Decision 2)
- `ui/Field` and `ui/Button`: use them, don't edit them
- the guest cart logic

**Do:**
- Build the form with `ui/Field`, `ui/Button` and the Tailwind tokens.
- On submit:
  - call `applyCode`, then `load()` the review
  - keep sending `review.total` as `expectedTotal`
- Show the API's `error.message` in the Field's error slot, and keep the text the customer typed.
- Disable the button while the request is running.

**Acceptance:**
- Applying `welcome10` updates the total to the server's figure.
- `NOPE`, `OLD20`, `OFF15`, an empty code and a used code each show the API's message, and the cart keeps whatever code it had.
- Placing an order with `WELCOME10` applied answers 201, not `PRICE_CHANGED`.
- `npm run lint` and `npm run typecheck` pass.

**Verify:** run `cd apps/web && npm run dev` against the local API and try each code in the browser.

---

## Task 6: The discount row in the summary, and Remove (web)
**Goal:** the checkout summary explains the total, and the customer can take the code off.

**May change:**
- `CheckoutPage.tsx`
- `DiscountCodeForm.tsx`

**Must not change:**
- `apps/api`
- `cartStore.ts` (its actions are done in Task 5)
- the cart page
- `OrderTotals.jsx` and `OrderSummaryPage.jsx`
- the money maths: show the server's `amount`, never compute one

**Do:**
- Add a row "Discount (CODE, N%)" showing −amount, between Shipping and Total. Hide it when `discount` is null.
- Add a "Remove" button that calls `removeCode` and then `load()`.

**Acceptance:**
- On screen, subtotal − discount + shipping = total, and it matches the server.
- After Remove:
  - the row is gone and the total goes back up
  - the code box is available again
  - removing twice gives no error
- Checkout without a code looks and works as before.
- `npm run lint` and `npm run typecheck` pass.

**Verify:**
- In the browser: apply a code, check the row, remove it, then apply a different code.
- Run lint and typecheck.

---

## Task 7: A code that goes bad, and the cart page line (web)
**Goal:** a code that goes bad blocks checkout and offers a way forward. The cart page shows the same discount as checkout.

**May change:**
- `CheckoutPage.tsx`
- `DiscountCodeForm.tsx`
- `components/OrderTotals.jsx` (an optional `discount` row)
- `hooks/useCartTotals.js`
- `pages/CartPage.jsx`

**Must not change:**
- `apps/api`
- `cartStore.ts`
- `OrderSummaryPage.jsx`, which is fed by router state and is outside this flow
- the money maths

**Do:**
- When `discount.problem` is set:
  - show the problem next to the code, with Remove as the fix
  - set `reason` to "Remove the discount code to continue."
- When `POST /orders` answers with a discount error:
  - show the message and reload the review
  - check that the existing `catch` already does this
- On the cart page:
  - pass `server.discount` through `useCartTotals`
  - show it with `OrderTotals`
  - show nothing when signed out (guest carts have no code)

**Acceptance:**
- A code expired by SQL while it sits on the cart:
  - after a reload, shows "Expired"
  - leaves "Place order" disabled until the customer clicks Remove
- When a code goes bad between the review and placing the order:
  - the page shows the API's message
  - it reloads into the blocked state
- The cart page's discount line and total match checkout.
- Other pages that use `OrderTotals` look the same as before.
- `npm run lint` and `npm run typecheck` pass.

**Verify:**
- In the browser: expire the code by SQL before a reload, then again just before clicking Place order. Restore the row afterwards.
- Compare the cart page with the checkout page.
- Run lint and typecheck.

---

## Task 8: Final review (a person, not an agent)
**Goal:** a person confirms the whole feature works end to end and reads every change before the branch is merged.

**Steps:**
1. Read the whole branch diff, file by file: `git diff main...discount-api -- <file>`, for each file in `git diff --stat main...discount-api`. Check each file against:
   - its task's "must not change" list
   - the CLAUDE.md rules
   - `docs/decisions.md`
2. Pay with a Stripe test card:
   - start with `stripe listen --forward-to` the webhook route
   - apply `HALF`, place the order and pay with `4242…`
   - Stripe's page shows the discount, and its total matches `orders.total_cents`
   - the webhook marks the order paid, with no "doesn't match" log
   - `GET /orders/:id` shows the discount
3. Pay for one order with no code, to check nothing regressed.
4. Check the mobile app's checkout with no code. It should be unchanged (Decision 2).
5. Run `npm test` in `apps/api`, and `npm run lint` and `npm run typecheck` in `apps/web`.

**Acceptance:** every step passes, and every file in the diff belongs to a task that was allowed to change it.
