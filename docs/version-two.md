# Version two: polish list

What the pre-v1 review of the customer-facing text found and v1 leaves for later. Most visible first.
Fixed on the polish-v1 branch, so not here: tab title and icon, the title separator, the footer, the practice and style guide
pages, "Sign in" wording, out-of-stock products that could still be added, the web app's 404, robots.txt in production,
and the storefront's browser calls to `undefined/api/v1`.

## The two apps still feel like two sites

1. **The header changes with the app.** The storefront (`apps/storefront/app/layout.tsx`) always shows "Sign in", even to a
   signed-in customer, and has no account or Admin link. The web app (`apps/web/src/components/Header.jsx`) shows "Hi Maya".
   The storefront needs to know who is signed in (a `/me` call from a small client component, as `CartCount` does for the cart).
2. **Two home pages.** The header's Home is `<a href="/">`, the storefront's 12 products with no search or pager. In-app links
   (`<Link to="/">` in `CartPage`, `OrderHistoryPage`, `CheckoutPage`) open the web app's `HomePage` instead: search,
   sort, 4 per page, and a tab title like "4 products" ("0 products" while loading). Pick one home and point every link at it.
3. **Dollars, but British wording.** `apps/shared/format.ts` formats USD, while `AddressForm.jsx` says "Postcode" and
   defaults the country to "GB", and the text uses "Forgotten your password?", "colour", "cancelled".

## Sign in

4. **The email-link form sits inside the password form** (`EmailLinkForm` in `LoginPage.jsx`): Enter in its field submits the
   password form and shows "Please enter your password." Its request also has no error handling.
5. **The API's own wording:** `apps/api/src/services/twoStepService.js` still says "Two step sign in is already on"; the web
   app now says "Two-step sign-in".

## Product, cart, checkout

6. **No visible "added" message.** Add to cart, in both apps, only tells screen readers; sighted customers see the small
   cart count change.
7. **Categories can't be found.** `/categories/[slug]` is in the sitemap but nothing links to it. Its sort labels ("Cheapest
   first / Newest first") differ from the home page's ("Featured / Price low to high").
8. **"Thank you!" before payment** on the checkout's placed state (`CheckoutPage.tsx`), followed by "It's waiting for payment."
9. **Raw statuses.** `StatusBadge.jsx` shows "Pending" where "Awaiting payment" would say what's needed. `OrderPage.jsx`
   writes "Shipping free" where the cart and checkout write "Free".
10. **"Add one" leaves checkout.** With no saved address, checkout links to `/account` with no way back.
11. **Every busy button says "Sending..."** (`components/ui/Button.tsx`): Sign in, Place order, Remove, Apply.
12. **A disabled button looks enabled on the storefront.** `apps/shared/store.css` has no `:disabled` style: the "Out of
    stock" button and the disabled "Add to cart" shown while stock loads look clickable.

## Empty, loading and error states

13. **Pages that wait forever when the API fails:** `OrderConfirmationPage.jsx` (where Stripe returns the customer),
    `SecurityPage.jsx`, the passkey list in `Passkeys.jsx` (also rename), and "Pay now" (`lib/pay.js`), which does nothing.
14. **The storefront's 404 and error pages are Next's defaults.** It has no `not-found.tsx` or `error.tsx`, so it shows "404 |
    This page could not be found." (the web app says "Sorry, we can't find that page.") and Next's generic error if the API
    is down.
15. **Raw error text.** A network failure shows "Failed to fetch", or the fallback "Something went wrong" (`lib/api.js`).
16. **Empty "Your orders" has no heading** (`OrderHistoryPage.jsx`), so focus doesn't move there; its link says "Visit the
    shop" where the empty cart says "Back to the shop".
17. **Pager edge cases** (`HomePage.jsx`): "Page 1 of 1" with both buttons off; likely "Page 1 of 0" with no results; "No
    products match your search." when only the sale filter is on.

## Smaller things

18. **The Security page is terse**: "Password: Yes/No", "Two-step sign-in: Off.". The empty passkey text reads like an
    instruction. The recovery code screen (`TwoStepCode.jsx`) has no way back to the six-digit code.
19. **The "/" shortcut** on the web app's home (`SearchBar.tsx`) also blocks typing "/" in the search box.
20. **"Cornerstore" in the header isn't a link home**, in either app; "Back to top" shows on short pages.
21. **An unreachable page.** The web app's `/products/:id` (`ProductPage.tsx`) expects a number, but every product link uses
    the slug and goes to the storefront.

## Admin

22. **A paid order can say "Payment: pending".** The admin order page (`OrderDetailPage.jsx`) shows `payments[0]`, and
    `getAdminOrder` in `apps/api/src/services/adminOrderService.js` loads payments in no set order. Every "Pay now" creates
    a new payment, so when a customer retries, the page shows the first, abandoned attempt. Show the latest one (or all of them).

## Email

23. **No email is sent.** Password reset links (`resetService.js`), sign-in links (`linkRoutes.js`) and email confirmation
    links (`authController.js`) are written to the server log outside production, and go nowhere in production. A customer
    who forgets their password can't get back in.
