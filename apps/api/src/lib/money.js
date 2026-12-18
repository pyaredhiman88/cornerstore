// The cart's money rules: whole cents, and free shipping from 5000 cents (fifty dollars), otherwise 500.
// They live only here: the web cart shows the amounts the API sends (docs/review-notes.md, point 2).
export function cartSubtotal(lines) {
    return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

const FREE_SHIPPING_FROM = 5000;

export function shippingFor(subtotal) {
    if (subtotal === 0 || subtotal >= FREE_SHIPPING_FROM) return 0;
    return 500;
}

// How many cents more the items need for free shipping: 0 once they ship free, and 0 for an empty cart
export function freeShippingRemaining(subtotal) {
    if (subtotal === 0) return 0;
    return Math.max(0, FREE_SHIPPING_FROM - subtotal);
}

// A discount is a whole-number percentage of the items subtotal only, never of shipping.
// Integer maths, rounded down, so it stays in whole cents (docs/decisions.md).
export function discountFor(subtotal, percent) {
    if (!percent) return 0;
    return Math.floor((subtotal * percent) / 100);
}

// Free shipping is judged on the subtotal before the discount. percent is already limited to
// 1..100, so the items can't go below zero; the clamp is a guard in case that ever changes.
export function orderTotal(subtotal, discount = 0) {
    return Math.max(0, subtotal - discount) + shippingFor(subtotal);
}

// Cents as the customer reads them: the same format as the website's formatPrice (apps/shared/format.ts)
export function formatPrice(cents) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
