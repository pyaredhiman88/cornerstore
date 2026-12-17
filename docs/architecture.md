# Architecture

```mermaid
flowchart LR
  subgraph Internet
    browser["Browser<br/>customer or admin"]
    phone["Phone app<br/>Flutter"]
  end
  subgraph Server["Our server: Docker Compose"]
    caddy["Caddy"]
    storefront["Storefront<br/>Next.js"]
    api["API<br/>Express"]
    db[("PostgreSQL")]
    garage[("Garage<br/>photos")]
    staging["Staging API<br/>+ its own database"]
  end
  subgraph Services["Outside services"]
    stripe["Stripe"]
    google["Google"]
    fcm["Firebase<br/>Cloud Messaging"]
    github["GitHub Actions<br/>+ GHCR"]
  end

  browser -- "HTTPS: pages, JSON, session cookie, WebSocket" --> caddy
  phone -- "HTTPS: JSON with a Bearer token, WebSocket with a ticket" --> caddy
  caddy -- "catalogue page requests" --> storefront
  caddy -- "/api, /ws, /uploads" --> api
  caddy -- "staging host" --> staging
  storefront -- "product and category reads" --> api
  api -- "product id + shared secret: refresh this page" --> storefront
  api -- "SQL via Prisma" --> db
  api -- "photo files over S3" --> garage
  api -- "checkout session: lines and total" --> stripe
  browser -- "card details, never through us" --> stripe
  stripe -- "signed webhook: payment completed" --> caddy
  api -- "OAuth code for the user's profile" --> google
  api -- "push messages" --> fcm
  fcm -- "notifications" --> phone
  github -- "SSH: a commit id only; the API image" --> api

  style Server stroke-dasharray: 6 4
```

The dotted line is where trust changes. Anything that crosses it is checked on arrival: a session token, a webhook signature,
the revalidate secret, or a deploy key that may only run `ops/deploy.sh`.

**Browser.** Customers and admins use two front ends at the same address: the storefront's pages and the web app (cart,
checkout, account, `/admin`). Signing in sets an HttpOnly session cookie, which page code can't read.

**Phone app.** Calls the same API with a Bearer token instead of a cookie. To open the live line, it first asks for a
single-use 30-second ticket. It receives push notifications through Firebase.

**Caddy.** The only service open to the internet, on ports 80 and 443. It provides HTTPS, redirects plain HTTP, and sends
`/`, `/products/*`, `/categories/*` and `/sale` to the storefront and `/api`, `/ws` and `/uploads` to the API. Every other
path gets the web app's built files. A second host name points to the staging API.

**Storefront.** Next.js renders the catalogue pages from the API and caches them. When an admin saves a product, the API asks
the storefront to refresh that page. That request carries a shared secret, so it is refused without it.

**API.** Express 5 under `/api/v1`, plus a read-only GraphQL endpoint for the catalogue, live stock and order updates over
WebSockets at `/ws`, and photo uploads. Prices, stock and payment state are decided here and nowhere else. When the
container starts, it applies any new migrations.

**PostgreSQL.** All the shop's data, reached only from inside the server through Prisma. It has no published port.
Backed up every night by `ops/backup.sh`.

**Garage.** Self-hosted S3 storage for product and review photos, so they survive container rebuilds. It runs as one node,
so there is one copy of each photo. On a laptop, photos go in `apps/api/uploads` instead.

**Staging API.** The same API image with its own database. Every merge to `main` deploys here first.

**Stripe.** Hosts the payment page, so card details never reach us. Only a webhook signed by Stripe can mark an order paid.

**Google.** Sign in with Google: the API exchanges the returned code for the user's profile.

**Firebase Cloud Messaging.** Delivers push notifications to the phone app. Sending is switched off when no service account key is set.

**GitHub Actions and GHCR.** Build the API image for each commit and deploy it. The deploy key may run only `ops/deploy.sh`,
and it sends nothing but a 40-character commit id.
