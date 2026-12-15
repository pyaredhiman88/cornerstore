# Threat model

Cornerstore, 2026-12-14. Look again whenever the drawing changes: a new box, a new arrow, a new company we send data to, a new role.

## What we're building

The customer's browser (the React app and the storefront) and the Flutter app talk to our API. The API talks to the database and
the image folder. The browser goes to Stripe's page to pay, and Stripe calls our webhook back. The admin uses the same web app.

## Where trust changes

1. Between the customer's side (browser, phone) and our API. Everything that crosses it is a wish.
2. Around Stripe. Its calls to us cross the public internet: the webhook is checked by its signature.
3. Around the database. Only the API crosses it.
4. Around us. Our laptops, our GitHub account, our hosting account.

## What we protect

Customers' personal details and accounts. Money (goods without payment). Stock and prices. The shop being open at all.

## Threats

Likely and bad: low, medium or high. Status: done, planned, open or accepted.

| # | Threat | Likely | Bad | What we do | Status |
|---|--------|--------|-----|------------|--------|
| 1 | Reading someone else's order by its id | high | high | Ownership in every query, the sweep test (18.11) | done |
| 2 | Changing the price in the order request | high | high | Prices from our database, the expected total (18.7) | done |
| 3 | A stolen session cookie | medium | high | HttpOnly, 15-minute tokens, HTTPS (18.13, 18.14) | done |
| 4 | A script in a name or an address | medium | high | React's escaping, the Content Security Policy (18.3, 18.14) | done |
| 5 | SQL in the search box | low | high | Prisma's parameters (18.4) | done |
| 6 | A request sent from another site | medium | medium | The SameSite cookie, JSON-only bodies, CORS (18.5) | done |
| 7 | Guessing passwords, stolen password lists | high | high | Limits by address and by account (18.6, 18.12) | done |
| 8 | Taking over an account through a reset | medium | high | A hashed, single-use, 30-minute token (18.12) | done |
| 9 | A customer on the admin routes | medium | high | The role read from the database, the admin sweep (17.8, 18.11) | done |
| 10 | A forged "paid" message | medium | high | Stripe's signature over the raw body (18.16) | done |
| 11 | A harmful upload | medium | medium | First bytes, our own name, pixel and upload limits (18.15) | done |
| 12 | A leaked secret or a vulnerable package | medium | high | Secrets out of git, the config check, npm audit (18.8) | done |
| 13 | Holding limited stock with unpaid orders | medium | medium | Unpaid orders expire (Section 25); a limit on pending orders per account | planned |
| 14 | No record of who changed what | medium | medium | An audit log (18.18) | planned |
| 15 | Signing up reveals which emails have accounts | medium | low | Findings, number 6 | open |
| 16 | Someone takes over our GitHub or hosting account | low | high | Two-step sign-in on both | open |
| 17 | A flood from thousands of machines | low | high | The host's protection | accepted |
