// The cart's money rules, the same ones the React cart uses: whole cents, and free shipping from
// 5000 cents (fifty dollars), otherwise 500. On the server, these are the numbers that count.
export function cartSubtotal(lines) {
    return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

export function shippingFor(subtotal) {
    if (subtotal === 0 || subtotal >= 5000) return 0;
    return 500;
}

// A discount is a whole-number percentage of the items subtotal only, never of shipping, rounded
// down to whole cents so the shop never gives away a fraction of a cent. subtotal * percent is an
// integer, so the division is the only step that can leave a fraction, and floor removes it.
export function discountFor(subtotal, percent) {
    if (!percent) return 0;
    return Math.floor((subtotal * percent) / 100);
}

// Free shipping is judged on the subtotal before the discount. percent is already limited to
// 1..100, so the items can't go below zero; the clamp is a guard in case that ever changes.
export function orderTotal(subtotal, discount = 0) {
    return Math.max(0, subtotal - discount) + shippingFor(subtotal);
}
