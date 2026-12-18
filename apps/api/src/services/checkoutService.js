import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { cartSubtotal, shippingFor, discountFor, orderTotal } from "../lib/money.js";
import { cartDiscountFor } from "./discountService.js";
import { calculateTax } from "../lib/tax.js";

// The tax on this cart, sent to this address: asked of the tax service, never worked out here
export async function taxFor(db, userId, addressId, rows, discountCents) {
    const address = await db.address.findFirst({ where: { id: addressId, userId } });
    if (!address) throw new HttpError("No such address", 404, "ADDRESS_NOT_FOUND");
    const lines = rows.map(r => ({
        productId: r.productId, price: r.product.priceCents, quantity: r.quantity, taxCode: r.product.taxCode
    }));
    return calculateTax({ lines, discount: discountCents, shipping: shippingFor(cartSubtotal(lines)), address });
}

function problemWith(product, quantity) {
    if (!product.isActive) return "No longer available";
    if (product.stock === 0) return "Out of stock";
    if (product.stock < quantity) return `Only ${product.stock} left`;
    return null;
}

// A plain look at the cart, against the database as it is right now. It changes nothing.
export async function reviewCart(userId, addressId = null) {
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
    // The same discount as getCart: a code with a problem stays, takes nothing off, and blocks checkout
    const applied = await cartDiscountFor(prisma, userId);
    const discount = applied && { ...applied, amount: applied.problem ? 0 : discountFor(subtotal, applied.percent) };
    const canCheckout = lines.every(l => !l.problem) && !discount?.problem;
    // the tax needs to know where it's going: until an address is picked, there's no tax line and no final total
    const taxed = canCheckout && addressId ? await taxFor(prisma, userId, addressId, rows, discount?.amount ?? 0) : null;
    return {
        canCheckout, lines, subtotal, shipping, discount,
        tax: taxed ? taxed.tax : null,
        total: orderTotal(subtotal, discount?.amount ?? 0) + (taxed?.tax ?? 0)
    };
}
