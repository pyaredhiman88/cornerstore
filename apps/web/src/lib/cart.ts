// The cart's calculations, from the classic store's js/cart.js. One change: they take the product list,
// because here the products arrive by fetch.
import type { Product, CartLine, OrderLine } from "../types";

export function lineTotal(item: CartLine, products: Product[]): number {
    const product = products.find(p => p.id === item.productId);
    if (!product) return 0;
    return product.price * item.quantity;
}

export function cartSubtotal(cart: CartLine[], products: Product[]): number {
    return cart.reduce(function (sum, item) {
        return sum + lineTotal(item, products);
    }, 0);
}

// An order's lines carry their own price, copied at the moment of purchase, so no product list is needed.
export function orderSubtotal(lines: OrderLine[]): number {
    return lines.reduce(function (sum, line) {
        return sum + line.price * line.quantity;
    }, 0);
}

export function shippingFor(subtotal: number): number {
    if (subtotal === 0 || subtotal >= 5000) {
        return 0;
    }
    return 500;
}

export function cartCount(cart: CartLine[]): number {
    return cart.reduce(function (sum, item) {
        return sum + item.quantity;
    }, 0);
}
