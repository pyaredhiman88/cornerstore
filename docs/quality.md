# Quality checks

Lighthouse 13.8 in Chrome DevTools, mobile, on 15 December 2026.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Home, development server | 78 | 98 | 100 | 66 |
| Product, development server | 78 | 100 | 96 | 61 |
| Cart, development server | 99 | 96 | 96 | 54 |
| Home, built, after the fixes | 96 | 100 | 96 | 66 |

- SEO: crawlers are kept out on purpose anywhere but the live shop (robots.ts).
- Best practices on the build: the API runs on another port here. Measure again once it's live.

Found only with the keyboard:
- No skip link: every page began with the whole menu.
- Add to cart said nothing to a screen reader.
- Every Remove button was just "Remove".
- A product card's focus ring was a sliver.

AI review of the cart page, each claim checked by hand:
- After Remove, nothing has focus, so a screen reader says nothing. Later.
- Plus and minus change the quantity silently. Later: announce it.
