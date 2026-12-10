import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { cartSubtotal, shippingFor } from "../lib/money.js";

function problemWith(product, quantity) {
    if (!product.isActive) return "No longer available";
    if (product.stock === 0) return "Out of stock";
    if (product.stock < quantity) return `Only ${product.stock} left`;
    return null;
}

// A plain look at the cart, against the database as it is right now. It changes nothing.
export async function reviewCart(userId) {
    const rows = await prisma.cartItem.findMany({
        where: { userId }, include: { product: true }, orderBy: { productId: "asc" }
    });
    if (rows.length === 0) throw new HttpError("Your cart is empty", 400, "CART_EMPTY");
    const lines = rows.map(r => ({
        productId: r.productId, name: r.product.name, price: r.product.priceCents, quantity: r.quantity,
        lineTotal: r.product.priceCents * r.quantity, stock: r.product.stock, problem: problemWith(r.product, r.quantity)
    }));
    const subtotal = cartSubtotal(lines);
    const shipping = shippingFor(subtotal);
    return { canCheckout: lines.every(l => !l.problem), lines, subtotal, shipping, total: subtotal + shipping };
}
