// The cart's money rules, the same ones the React cart uses: whole cents, and free shipping from
// 5000 cents (fifty dollars), otherwise 500. On the server, these are the numbers that count.
export function cartSubtotal(lines) {
    return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

// Free shipping from fifty dollars; otherwise five
export const FREE_SHIPPING_FROM = 5000;
export const SHIPPING_FEE = 500;

export function shippingFor(subtotal) {
    if (subtotal === 0 || subtotal >= FREE_SHIPPING_FROM) return 0;
    return SHIPPING_FEE;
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
