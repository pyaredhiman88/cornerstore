// The cart's money rules, the same ones the React cart uses: whole cents, and free shipping from
// 5000 cents (fifty dollars), otherwise 500. On the server, these are the numbers that count.
export function cartSubtotal(lines) {
    return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

export function shippingFor(subtotal) {
    if (subtotal === 0 || subtotal >= 5000) return 0;
    return 500;
}
