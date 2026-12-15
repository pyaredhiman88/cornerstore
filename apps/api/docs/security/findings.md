# Security findings

Review of 2026-12-14. Verdicts: **confirmed** (shown with a real request), **fixed**, **open** (not checked yet).

## 1. An order readable by its id alone — confirmed, removed
Planted for this lesson. Confirmed by a request: signed in as Maya, she read Sam's order 9.
The planted branch is deleted. On main, every order route scopes its query by the signed-in user (`where: { id, userId }`), and someone else's order gets a 404.

## 2. A two-step pending token worked as a session — confirmed, fixed
`requireUser` accepted any JWT signed with `JWT_SECRET`, so the five-minute `two-step` token worked as a full session.
Confirmed by a request. Fixed: session tokens carry `purpose: "session"`, and `requireUser` and the WebSocket sign-in (`src/realtime/socket.js`) refuse any other.
Test: `test/auth.test.js`, "refuses a pending two-step token as a session" (a Bearer pending token gets 401 on `/api/v1/me`).

## 3. Link sign-in on an unverified account — open
Not checked yet.

## 4. Inactive products in the category listing — open
Not checked yet.

## 5. GraphQL aliases — open
Not checked yet.

## 6. Register says an email is taken — open
Not checked yet.

## 7. Phone token moved — open
Not checked yet.

## 8. The app's sign-in code travels in a custom-scheme link — open
After Google, the server sends the phone `cornerstore://app/signed-in?code=…`. Any app can register that scheme, and the one-time code
is swapped for a session with nothing else (five minutes, once). The fix is PKCE between the app and our server: the app sends a
challenge when it opens the sign-in page and the matching secret with the code. Or a verified https link instead of the scheme.
