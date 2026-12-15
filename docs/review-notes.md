# Review notes

Is it correct? Does it handle failure? Is anything repeated? Can a newcomer find their way?

1. The web type check was red since Section 17, and nothing ran it. Fixed: jest-dom's types.
2. Free shipping at 5000 lived in the API and in the web cart: change one, the other is wrong.
3. A guest's cart only knew the first 50 products: product 170 vanished.
4. With the API down, a guest's cart said "Your cart is empty".
   Fixed 2 to 4 together: the server prices a guest's cart too (POST /cart/quote).
5. formatPrice dropped the cents ("$78.7"), and a test expected it. Fixed.
   Later: the phone formats prices in two places (cart.dart, product.dart).
6. placeOrder: 68 lines, four jobs. Split into four named steps. Tests green.
7. Left behind: one console.log, a page nobody could reach (/confirmation), checkoutRules.js. Deleted.
8. Later: web components are 23 files in one folder. Group them by page when it grows.
