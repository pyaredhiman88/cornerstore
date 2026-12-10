# Error codes

Every error has the same shape: `{ "error": { "code": "...", "message": "...", "fields": { ... } } }`.
`code` is for programs and never changes. `message` is for people and may change. `fields` is only on validation failures.

| code | status | when |
| --- | --- | --- |
| INVALID_JSON | 400 | the request body is not valid JSON |
| INVALID_ID | 400 | an id in the address is not a positive whole number |
| INVALID_CURSOR | 400 | a cursor we can't read (made up, or cut short) |
| UNKNOWN_FILTER | 400 | a filter this list doesn't allow; the message lists the allowed ones |
| INVALID_FILTER | 400 | an allowed filter with a value of the wrong type |
| INVALID_SORT | 400 | a sort field this list doesn't allow |
| VALIDATION_FAILED | 422 | values break our rules; `fields` lists each one |
| UNKNOWN_USER | 422 | the userId in the body does not exist |
| PRODUCT_NOT_FOUND | 404 | no such product, or it is switched off |
| CATEGORY_NOT_FOUND | 404 | no such category |
| ROUTE_NOT_FOUND | 404 | no such address |
| REVIEW_EXISTS | 409 | this customer already reviewed this product |
| EMAIL_TAKEN | 409 | an account with this email already exists |
| BAD_CREDENTIALS | 401 | sign in failed; never says whether the email exists |
| NOT_SIGNED_IN | 401 | no token, or a forged or expired one |
| FORBIDDEN | 403 | signed in, but your role doesn't allow this |
| ADDRESS_NOT_FOUND | 404 | no such address, or it belongs to someone else |
| NOT_ENOUGH_STOCK | 409 | more than we have; the message says how many are left |
| CART_EMPTY | 400 | there is nothing in the cart to check out |
| OUT_OF_STOCK | 409 | an item sold out while the order was being placed; nothing was charged or kept |
| PRICE_CHANGED | 409 | the total the customer saw is not the total now; ask for a fresh review |
| BAD_STATUS_CHANGE | 409 | the order can't move from its status to that one |
| ORDER_NOT_FOUND | 404 | no such order, or it belongs to someone else |
| NOT_PAYABLE | 409 | only a pending order can be paid |
| NOT_CANCELLABLE | 409 | only a pending order can be cancelled |
| BAD_SIGNATURE | 400 | a webhook that isn't signed by Stripe with our secret |
| INTERNAL_ERROR | 500 | something broke on our side |

Once an app depends on a code, we don't rename it.
