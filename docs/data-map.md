# Data map

What the shop really stores about people, where, why, who else receives it, and how long we keep it. The privacy page is
written from this file, so it changes in the same pull request as the code (docs/review-checklist.md says so).
"Keep" times marked **?** are questions for a lawyer or an accountant, not decisions.

| Data | Where | Why | Who else receives it | How long |
| --- | --- | --- | --- | --- |
| Name, email, password hash | `users` | the account | the email service (email address only) | until the account is deleted |
| Authenticator secret, recovery codes, passkeys | `users`, `recovery_codes`, `passkeys` | two-step and passkey sign-in | nobody | until removed, or the account is deleted |
| Google sign-in link | `user_identities` (Google's id for the person) | sign in with Google | Google (they started it) | until disconnected, or deleted |
| Addresses | `addresses` | delivery | the tax service gets the delivery address of an order (to work out its tax); whoever ships the parcel | until removed, or deleted |
| Orders: lines, amounts, tax, the delivery copy | `orders`, `order_items` | the sale, the invoice, tax records | the payment company (line names and amounts; the customer types card and email on its own page), the tax service (delivery address, amounts) | **?** kept after deletion, without the account |
| Payments and refunds | `payments`, `refunds` | money in and out | the payment company (it holds the card; we never see it) | **?** with the orders |
| Invoices and credit notes (PDF) | private bucket, `invoices` | the legal record of a sale | the customer | **?** |
| Reviews | `reviews` | shown to other shoppers | public on the site | until deleted; after an account deletion, kept under "A former customer" |
| Cart, wishlist, stock alerts | `cart_items`, `wishlist_items`, `stock_alerts` | the shop's features | nobody | until removed, or deleted |
| Phone app tokens | `device_tokens` | order notifications | Firebase (Google) | until the app signs out, or deleted |
| Emails we sent | `emails` (kind, subject, status: no body) | "did my email arrive?" | the email service sent them | **?** (the address is blanked on deletion) |
| Cookies we set | the browser: `token` (signed in, httpOnly, 15 minutes); during sign-in only `two_step`, `passkey_challenge`, `google_login`, `google_link`; `consent` only when a marketing tool is configured | sign-in; remembering the choice | nobody | as listed |
| Cookie choices | `consents` (a random id, the choice, the date) | proof of consent | nobody | **?** |
| Shop events | `events` (no user, no IP; a visitor value that changes daily) | counting visits and sales | nobody | 90 days, then daily totals |
| Page speed | `web_vitals` (no user, no IP) | where the shop feels slow | nobody | **?** |
| Audit log | `audit_log` (who did what) | security, refunds by staff | nobody | **?** kept; never edited |
| Server logs | the API container's log: request paths (no bodies); for every refused request (403, 429, failed sign-ins) the IP address and user id | errors, security | the hosting company (it runs the server) | rotated by Docker: 3 files of 10 MB each (compose.yaml `logging`) **?** |
| Database backups | `backups/` on the server | recovering from a disaster | the hosting company | **?** deleted accounts reappear only if a backup is restored: run the deletions again after any restore |
