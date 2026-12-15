# Security review checklist

Run it on every change before a release, and on any pull request that touches sign in, money or admin.
Answer each line with evidence: a request, a search result, a test name. No evidence means: not checked yet.

## 1. Every new or changed route
- The right guard (public, signed in, admin), on the router and not only on the button?
- Every input validated: body, path and query. Types, ranges, lengths, unknown fields refused?
- If it takes an id, is ownership part of the query?
- Called twice, or a thousand times: does it need the strict rate limit?
- The response holds only what the caller needs: no hashes, no other people's emails?

## 2. Money
- Every price, discount and total from our database, on the server?
- Quantities whole numbers, within a range?
- The amount sent to Stripe read from the order row?
- The webhook signature verified, and the paid amount compared with the order?

## 3. Output
- Search the web apps for dangerouslySetInnerHTML and innerHTML. Each one justified and cleaned?
- Search the API for queryRaw and pool.query. Every value a parameter?

## 4. Sign in and sessions
- Passwords hashed with bcrypt, and never logged?
- The cookie HttpOnly, Secure in production, SameSite Lax?
- Every route that checks a secret has the strict rate limit?
- The same answer whether the account exists or not?
- Every token says what it's for, and every check reads that? (added 2026-12-14)

## 5. Secrets and dependencies
- .env untracked, and a history search for our key prefixes comes back empty?
- Nothing secret in a VITE_ variable?
- npm audit: anything high or critical? Read it, then decide.
- The lock file committed?

## 6. Errors and logs
- A 500 shows a plain message: no stack trace, no SQL?
- The logs say who did what, with no passwords, tokens or card details?

## 7. Tests
- The admin sweep green, and listing every admin route?
- A test for each refusal this change added?

Coming later in this section: headers (18.14), uploads (18.15), the audit trail (18.18).
