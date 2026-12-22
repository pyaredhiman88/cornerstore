import { prisma } from "../db.js";
import { enterSale, giveBack } from "../lib/saleGate.js";

// The doorman stands here, straight after sign-in: one small read of the cart, then the counter in Redis. Everyone who
// can't win hears "sold out" now, before the idempotency record, the tax call and the transaction.
// A place is given back whenever the answer isn't "placed": a failed order, a refused total, anything.
export async function saleDoor(req, res, next) {
    try {
        const cart = await prisma.cartItem.findMany({ where: { userId: req.user.id }, select: { productId: true, quantity: true } });
        const places = await enterSale(cart);
        if (places.length) res.on("finish", () => { if (res.statusCode !== 201) giveBack(places); });
        next();
    } catch (err) {
        next(err);
    }
}
