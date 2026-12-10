import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { getCart } from "./cartService.js";

// Why a code can't be used, in the order the plan checks it. A switched-off code answers the same
// as an unknown one, so nobody can tell which codes exist. db is prisma, or tx inside a transaction.
async function whatsWrong(db, userId, row) {
    if (!row || !row.isActive) return "NOT_FOUND";
    if (row.expiresAt && row.expiresAt <= new Date()) return "EXPIRED";
    const used = await db.order.findFirst({ where: { userId, discountCode: row.code }, select: { id: true } });
    if (used) return "ALREADY_USED";
    return null;
}

const errors = {
    NOT_FOUND: () => new HttpError("No such discount code", 404, "DISCOUNT_NOT_FOUND"),
    EXPIRED: () => new HttpError("This discount code has expired", 400, "DISCOUNT_EXPIRED"),
    ALREADY_USED: () => new HttpError("You have already used this discount code", 409, "DISCOUNT_ALREADY_USED")
};

const problems = { NOT_FOUND: "No longer valid", EXPIRED: "Expired", ALREADY_USED: "Already used" };

// The code row, if this customer may use it now; otherwise 404, 400 or 409. code is already upper case.
export async function findUsableCode(db, userId, code) {
    const row = await db.discountCode.findUnique({ where: { code } });
    const wrong = await whatsWrong(db, userId, row);
    if (wrong) throw errors[wrong]();
    return row;
}

// Applying a second code replaces the first: one row per customer
export async function applyCode(userId, code) {
    const row = await findUsableCode(prisma, userId, code);
    await prisma.cartDiscount.upsert({
        where: { userId },
        update: { discountCodeId: row.id },
        create: { userId, discountCodeId: row.id }
    });
    return getCart(userId);
}

// Removing twice is fine
export async function removeCode(userId) {
    await prisma.cartDiscount.deleteMany({ where: { userId } });
    return getCart(userId);
}

// The code sitting in the cart, or null. A code that has gone bad stays, with a problem, and takes nothing off.
export async function cartDiscountFor(db, userId) {
    const applied = await db.cartDiscount.findUnique({ where: { userId }, include: { discountCode: true } });
    if (!applied) return null;
    const { code, percent } = applied.discountCode;
    const wrong = await whatsWrong(db, userId, applied.discountCode);
    return { code, percent, problem: wrong ? problems[wrong] : null };
}
