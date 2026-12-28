# Decisions

Each one: what we chose, why, and what we gave up.

## Money is whole cents, and discounts round down
Prices, totals and discounts are integers in cents (`apps/api/src/lib/money.js`). A discount is
`floor(subtotal × percent / 100)`, taken off the items only, never shipping.
- **Why:** floating-point maths drifts by fractions of a cent, and rounding down never charges more than the stated percentage.
- **Gave up:** the customer loses up to a cent on some discounts. Every screen has to format cents. Only US dollars are supported.

## The server prices every cart, guests' too
The web cart shows what the API sends back (`POST /cart/quote` for guests).
- **Why:** free shipping used to live in two places and they disagreed. A guest's cart also lost products beyond the first 50 (`docs/review-notes.md`).
- **Gave up:** a request every time the cart changes, and the cart can't show prices while the API is down.

## Only Stripe's signed webhook marks an order paid
Payment is on Stripe's hosted page. Staff can move an order through its statuses but can't set it to paid.
- **Why:** no card data ever reaches us, and nobody can mark an order paid by mistake or on purpose.
- **Gave up:** control over how the payment page looks. An order stays pending until the webhook arrives.

## Stock is taken when the order is placed
One conditional update checks and takes the stock together, so two buyers can't get the last item.
- **Why:** no overselling, even when requests race.
- **Gave up:** an unpaid order holds its stock until it is cancelled. Nothing expires it yet (`apps/api/docs/api.md`, Known gaps).

## Short sessions, no refresh
A session is a 15-minute signed token, in an HttpOnly cookie for the web or a Bearer header for the phone. Changing your
password signs out every device.
- **Why:** a stolen token is useful for 15 minutes at most, and there's no refresh-token system to secure.
- **Gave up:** customers sign in again after 15 minutes. Every signed-in request also does a database lookup, to check the password date.

## Sign-in links work in any browser
- **Why:** a common case is asking for the link on a laptop and opening it on a phone. The token is random, lasts 15 minutes and works once.
- **Gave up:** tying the link to the browser that asked for it. A link is only as safe as the customer's inbox.

## Two front ends
Next.js for the catalogue pages and a Vite React app for the cart, account and admin, joined by Caddy and `apps/shared`.
- **Why:** catalogue pages are rendered on the server and cached, so they load fast and search engines can read them.
  The rest is private to each customer and works better as an app.
- **Gave up:** one consistent site. There are two headers and two home pages (`docs/version-two.md`, points 1 and 2).

## REST under /api/v1: add, don't change
Breaking changes need a new version. There's also a GraphQL endpoint for reading the catalogue.
- **Why:** the phone app can't be updated the moment the API changes (`apps/api/docs/api-changes.md`).
- **Gave up:** old fields and the old `/api` redirects have to be kept for a while. GraphQL is read-only.

## One server, Docker Compose, self-hosted storage
Postgres, Garage, the API, the storefront and Caddy all run on one machine.
- **Why:** cheap, and the whole system is described in one file, `compose.yaml`.
- **Gave up:** redundancy. If the machine is down, the shop is down. Garage keeps one copy of each photo, and the nightly
  backups are written to the same machine.

## Deploys go by commit, staging first, and roll back on their own
- **Why:** every image is traceable to a commit, and a bad image goes back by itself. The deploy key can only run `ops/deploy.sh`.
- **Gave up:** the pipeline deploys only the API. The web app and storefront ship by hand with `ops/release.sh`, and staging has no front end.

## Migrations only add
`ops/check-migrations.sh` blocks a pull request with a destructive migration unless its description includes a `Destructive:` line explaining why it's safe. Migrations run when the API starts.
- **Why:** the old image is still running while the new one starts, and it has to keep working against the new schema.
- **Gave up:** a rename takes two releases. A failed migration stops the API from starting, though the deploy then rolls back.

## Tests use a real database, one at a time
- **Why:** the bugs that matter here are in SQL, transactions and races, which mocks would hide. The tests refuse to run
  against any database whose name doesn't end in `_test`.
- **Gave up:** speed. API test files and browser tests run one after another.

## Rate limits are counted in memory
- **Why:** no extra service to run.
- **Gave up:** the counts reset when the API restarts, and a second API copy would keep its own counts.

## Reads that may be a moment old go to a replica
- **Why:** the product list, product pages, reviews and the admin's summaries were most of the primary's work. A streaming
  replica answers them, and the primary's busy time halved under the shop-day test.
- **Gave up:** a replica is a moment behind. Anything personal or that decides something (cart, orders, account, checkout)
  stays on the primary. A product changed in the last ten seconds is read from the primary too (five until 28.13 found the gap), and if the replica falls more
  than five seconds behind, every read goes back to the primary (`src/lib/replica.js`).

## Every connection goes through PgBouncer
- **Why:** each API copy keeps its own pool, so more copies meant "too many clients" errors. PgBouncer, in transaction mode,
  shares twenty real connections per database among all of them.
- **Gave up:** a connection is ours for one transaction only, so nothing may rely on a session: no session settings set with
  SET, no session advisory locks. Migrations take one, so they go straight to the database (`DIRECT_DATABASE_URL`).

## The events table is split into one partition per day
- **Why:** after 90 days a day of events becomes daily totals, and the whole day is dropped at once instead of deleting rows
  one by one, which left dead rows and a table that never shrank. Reports that ask about a few days read only those days.
- **Gave up:** a job has to make the days ahead (thirty of them, `rollUpEvents`), with an alarm if it stops or if anything lands
  in `events_default`. The key is now the id and the time together. Orders aren't partitioned: five tables point at them and
  about twenty lookups find an order by id alone, which would have to check every partition. Not worth it at our size.
