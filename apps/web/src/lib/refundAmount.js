// What the customer really paid for the lines coming back: their price, less their share of the order's discount, plus
// the tax charged on them. In cents. picked: productId -> quantity.
export function suggestedRefund(order, picked) {
    let price = 0,
        tax = 0;
    for (const l of order.lines) {
        const q = picked[l.productId] ?? 0;
        price += q * l.price;
        tax += Math.round((l.tax * q) / l.quantity);
    }
    const discount = order.subtotal > 0 ? Math.round(((order.discount ?? 0) * price) / order.subtotal) : 0;
    return price - discount + tax;
}
