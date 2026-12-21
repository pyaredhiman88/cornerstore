# Cornerstore

Cornerstore is an online shop. It has five parts:

- **API** (`apps/api`): a REST API that all the clients use.
- **Storefront** (`apps/storefront`): the home, product, category and sale pages, rendered on the server.
- **Web app** (`apps/web`): the cart, checkout, account pages and the admin area.
- **Phone app** (`apps/mobile`): a Flutter app.
- **Shared code** (`apps/shared`): cart logic, formatting and styles used by both web front ends.

## Live

- Shop: https://129-159-237-191.sslip.io
- API reference: https://129-159-237-191.sslip.io/docs

## Features

**Shopping**
- A catalogue with search, sorting, pages and a sale page. Each product has its own page, and stock levels update live.
- A cart for guests and signed-in customers. The server works out the prices, and the cart shows how far it is from free shipping.
- Discount codes: one per cart, taking a percentage off.
- Checkout with Stripe.
- Order history, and order pages whose status updates live.
- Saved delivery addresses.

**Accounts**
- Email and password, Google, passkeys, and two-step sign-in with recovery codes.
- Password reset and sign-in links by email are built, but no email is sent yet: outside production the link goes to the server log.

**Admin** (`/admin` in the web app)
- A dashboard, products (editing, photo upload, stock changes and their history), categories, orders and their status, and a list of products low on stock.

**Phone app**
- Browse, cart, checkout and orders, plus reorder, a wishlist, back-in-stock alerts, push notifications, and reviews with photos.
- Sign in with Google and two-step sign-in.
- A bar that shows when the phone is offline, and a cart that saves changes to send once it's back online.

**API**
- REST under `/api/v1`. The reference is at `/docs` and the machine-readable spec at `/openapi.json`.
- A read-only GraphQL endpoint for the catalogue at `/graphql`.
- `/api/healthz` (is the database reachable?) and `/api/version` (which commit is running).

## Stack

| Part | Built with |
| --- | --- |
| API | Node 26, Express 5, Prisma 7, PostgreSQL 18, Zod, Stripe, WebSockets (`ws`), Firebase Admin (push), S3 photo storage on Garage, sharp |
| Storefront | Next.js 16, React 19, Tailwind 4, TypeScript |
| Web app | React 19, Vite 8, React Router, Zustand, Tailwind 4 |
| Phone app | Flutter |
| Tests | Vitest, Supertest, Testing Library, Playwright |
| Hosting | One server running Docker Compose, Caddy (HTTPS and routing), GitHub Actions, GitHub Container Registry |

## Run it locally

You'll need Node 26 and PostgreSQL.

**API** (port 3000)

```sh
cd apps/api
npm ci
cp .env.example .env   # then fill in your own values
# at least DATABASE_URL (your own user and a new database name) and TOTP_KEY (openssl rand -hex 32)
npm run db:migrate     # generate the Prisma client and apply the migrations
npm run db:seed        # sample products, customers and an admin
npm run dev
```

Time zones: the store asks PostgreSQL for UTC on every connection (`src/db.js`), so dates are right whatever zone your database
uses. A copy of the store from before Section 25 doesn't, and on a database set to your computer's zone (Postgres.app does that)
every date Prisma reads is off by your zone's offset. One line fixes it for good, in psql:

```sql
ALTER DATABASE cornerstore SET timezone TO 'UTC';   -- use your database's name; reconnect afterwards
```

**Web app** (port 5173). Set `VITE_API_URL=http://localhost:3000` first.

```sh
cd apps/web
npm ci
npm run dev
```

**Storefront** (port 3001, because the API is already on 3000). Set `API_URL` and `NEXT_PUBLIC_API_URL` to `http://localhost:3000`, and set `SITE_URL` and `REVALIDATE_SECRET`.

```sh
cd apps/storefront
npm ci
npm run dev -- -p 3001
```

On your machine, the web app and the storefront run on separate ports. In production, Caddy serves both from one address (see `apps/web/Caddyfile`).

## Tests

The API tests and the browser tests use their own database, set in `apps/api/.env.test`. Its name must end in `_test`, or the tests refuse to run. Create it once:

```sh
cd apps/api
DATABASE_URL=postgres://postgres@localhost:5432/cornerstore_test npm run db:migrate
```

Then:

```sh
# API: lint and tests
cd apps/api
npm run lint
npm test
npm run test:reset   # set the test database back to the seed data

# Web app: lint, type check, tests
cd apps/web
npm run lint
npm run typecheck
npm test

# Storefront
cd apps/storefront
npm run lint
```

**Browser tests** (Playwright, in `e2e/`) start the API, the storefront and the web app themselves. They need the same values CI sets: `VITE_API_URL`, `API_URL` and `NEXT_PUBLIC_API_URL` set to `http://localhost:3000`, `SITE_URL=http://localhost:5173`, and a `REVALIDATE_SECRET`. From the root:

```sh
npm ci
npx playwright install   # a one-time Playwright step: downloads the browsers
npm run test:e2e
```

**The live shop**, after a release:

```sh
./ops/smoke.sh
```

CI (`.github/workflows/ci.yml`) runs the lint, the tests, the web build and the browser tests on every pull request.

## Deployment

Everything runs on one server, defined in `compose.yaml`: Postgres, the API, Garage for photo storage, the storefront, and Caddy serving the web app. A separate staging API with its own database also runs there.

- **The API deploys on every merge to `main`** (`.github/workflows/deploy.yml`). The workflow builds an image tagged with the commit and pushes it to GHCR. It then deploys to staging and production in turn, each through `ops/deploy.sh`. If the new version isn't healthy within three minutes, the script puts the previous image back and the run fails. If staging fails, the workflow opens an issue. After production it runs `ops/smoke.sh`.
- **Migrations** run when the API container starts. On pull requests, `ops/check-migrations.sh` blocks any destructive migration unless a line in the description starting with `Destructive:` explains why it's safe.
- **Rebuilding everything on the server:** `ops/release.sh` rebuilds and restarts all the services, keeping the old images. `ops/rollback.sh` goes back to them.
- **Backups:** `ops/backup.sh` saves the database and the photos every night at 03:30 (`ops/cornerstore-backup.timer`) and keeps them for seven days.
- **Android:** every merge to `main` that changes `apps/mobile` builds a release APK and attaches it to the workflow run.

## Further docs

- `docs/architecture.md`: what runs where, what travels between the parts, and where trust changes.
- `docs/decisions.md`: the main decisions, why we made them, and what we gave up.
- `apps/api/docs/api.md`: how the API is designed. `errors.md` lists the error codes and `api-changes.md` the change policy.
- `apps/api/docs/security/`: the threat model, the security checklist, findings and the incident plan.
- `docs/review-checklist.md`: how to review a pull request.
- `docs/quality.md`: Lighthouse and accessibility results.
- `docs/version-two.md`: what's left for version two.

## License

MIT. See `LICENSE`.
