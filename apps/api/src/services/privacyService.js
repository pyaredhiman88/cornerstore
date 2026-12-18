import bcrypt from "bcrypt";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { HttpError } from "../lib/HttpError.js";
import { audit } from "../lib/audit.js";
import { logger } from "../logger.js";
import { signPurposeToken, readPurposeToken } from "../lib/tokens.js";
import { sendEmail } from "../lib/mailer.js";

const DAY = 24 * 60 * 60 * 1000;

// A complete profile of a person is exactly what someone who stole a session wants: ask who's there first.
// The password, or, for an account without one (Google only), a sign-in in the last five minutes.
export async function confirmIdentity(userId, password, signedInAt) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user.passwordHash) {
        if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
            throw new HttpError("That password isn't right", 401, "BAD_CREDENTIALS");
        }
    } else if (Date.now() - signedInAt * 1000 > 5 * 60 * 1000) {
        throw new HttpError("Please sign in again first, then try within five minutes", 401, "SIGN_IN_AGAIN");
    }
    return user;
}

// Everything we hold about one person, table by table, each choosing its fields on purpose.
// Left out: the password hash, the authenticator secret, recovery codes, device tokens' full values, other people.
export async function exportData(userId) {
    const recent = await prisma.auditLog.findFirst({
        where: { userId, action: "data.exported", at: { gt: new Date(Date.now() - DAY) } }
    });
    if (recent)
        throw new HttpError(
            "You downloaded your data in the last 24 hours. Please try again tomorrow.",
            429,
            "EXPORT_LIMIT"
        );
    const u = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            addresses: true,
            reviews: { include: { product: { select: { name: true } } } },
            cartItems: { include: { product: { select: { name: true } } } },
            wishlistItems: { include: { product: { select: { name: true } } } },
            stockAlerts: { include: { product: { select: { name: true } } } },
            identities: true,
            passkeys: true,
            deviceTokens: true,
            orders: { orderBy: { id: "asc" }, include: { items: true, payments: true, refunds: true, invoices: true } }
        }
    });
    const emails = await prisma.email.findMany({ where: { userId }, orderBy: { id: "asc" } });
    // what our support team wrote about them: they have a right to read it too
    const notes = await prisma.supportNote.findMany({ where: { userId }, orderBy: { id: "asc" } });
    const data = {
        exportedAt: new Date().toISOString(),
        profile: { id: u.id, name: u.name, email: u.email, emailVerified: !!u.emailVerifiedAt, role: u.role },
        notificationSettings: { orderUpdates: u.notifyOrderUpdates, offers: u.notifyOffers },
        signInMethods: {
            password: !!u.passwordHash,
            twoStep: !!u.totpEnabledAt,
            google: u.identities.map(i => ({ connected: i.createdAt })),
            passkeys: u.passkeys.map(p => ({ name: p.name, added: p.createdAt, lastUsed: p.lastUsedAt }))
        },
        phones: u.deviceTokens.map(d => ({ platform: d.platform, lastSeen: d.updatedAt })),
        addresses: u.addresses.map(({ fullName, line1, line2, city, postcode, country }) => ({
            fullName,
            line1,
            line2,
            city,
            postcode,
            country
        })),
        orders: u.orders.map(o => ({
            id: o.id,
            placed: o.createdAt,
            status: o.status,
            totalCents: o.totalCents,
            taxCents: o.taxCents,
            discountCode: o.discountCode,
            deliverTo: {
                name: o.shipName,
                line1: o.shipLine1,
                line2: o.shipLine2,
                city: o.shipCity,
                postcode: o.shipPostcode,
                country: o.shipCountry
            },
            lines: o.items.map(i => ({
                name: i.productName,
                quantity: i.quantity,
                priceCents: i.unitPriceCents,
                taxCents: i.taxCents
            })),
            payments: o.payments.map(p => ({ amountCents: p.amountCents, status: p.status, at: p.createdAt })),
            refunds: o.refunds.map(r => ({
                amountCents: r.amountCents,
                reason: r.reason,
                status: r.status,
                at: r.createdAt
            })),
            documents: o.invoices.map(i => i.number)
        })),
        reviews: u.reviews.map(r => ({ product: r.product.name, rating: r.rating, text: r.body, at: r.createdAt })),
        cart: u.cartItems.map(c => ({ product: c.product.name, quantity: c.quantity })),
        wishlist: u.wishlistItems.map(w => w.product.name),
        stockAlerts: u.stockAlerts.map(s => s.product.name),
        emailsWeSent: emails.map(e => ({ kind: e.kind, subject: e.subject, status: e.status, at: e.createdAt })),
        supportNotes: notes.map(n => ({ note: n.body, at: n.createdAt }))
    };
    await audit(prisma, userId, "data.exported", "user", userId, null, null);
    await sendEmail({
        to: u.email,
        kind: "data_exported",
        userId,
        subject: "Your Cornerstore data was downloaded",
        text: [`Hi ${u.name},`, "", "A copy of your Cornerstore data was just downloaded from your account.",
            "If this wasn't you, change your password and reply to this email.", "", "Cornerstore"].join("\n")
    });
    return data;
}

// Step one of deleting: a request. The account is locked at once, and an email lets them (or the real owner) stop it.
export async function requestDeletion(userId) {
    const open = await prisma.order.count({ where: { userId, status: { in: ["paid", "shipped"] } } });
    const pendingRefund = await prisma.refund.count({ where: { order: { userId }, status: "pending" } });
    if (open || pendingRefund) {
        throw new HttpError(
            "You have an order on its way, or a refund in progress. We can delete your account once it's finished.",
            409,
            "DELETION_WAIT"
        );
    }
    // passwordChangedAt = now: every signed-in device is signed out
    const user = await prisma.user.update({
        where: { id: userId },
        data: { deletionRequestedAt: new Date(), passwordChangedAt: new Date() }
    });
    const days = config.DELETION_WAIT_DAYS;
    const token = signPurposeToken("keep-account", { sub: userId }, `${Math.max(days, 1)}d`);
    const link = `${config.CORS_ORIGIN}/account/keep?token=${token}`;
    await sendEmail({
        to: user.email,
        kind: "deletion_requested",
        userId,
        subject: "Your Cornerstore account will be deleted",
        text: [`Hi ${user.name},`, "", `We'll delete your Cornerstore account in ${days} days. Until then it's locked.`,
            `Changed your mind, or wasn't this you? Keep your account: ${link}`, "", "Cornerstore"].join("\n")
    });
    await audit(prisma, userId, "account.deletion_requested", "user", userId, null, null);
}

export async function keepAccount(token) {
    const payload = readPurposeToken("keep-account", token);
    if (!payload) throw new HttpError("This link has expired", 400, "LINK_EXPIRED");
    const { count } = await prisma.user.updateMany({
        where: { id: payload.sub, deletedAt: null, deletionRequestedAt: { not: null } },
        data: { deletionRequestedAt: null }
    });
    if (count === 0) throw new HttpError("This account isn't waiting to be deleted", 409, "NOT_CLOSING");
    await audit(prisma, payload.sub, "account.deletion_cancelled", "user", payload.sub, null, null);
}

// Step two, after the waiting period: one transaction per person. Delete what we've no reason to keep, anonymise what
// the records need, keep the financial record without the person in it. All of it or none of it.
export async function runDeletions(now = new Date()) {
    const due = await prisma.user.findMany({
        where: { deletedAt: null, deletionRequestedAt: { lte: new Date(now - config.DELETION_WAIT_DAYS * DAY) } }
    });
    for (const user of due) {
        try {
            await prisma.$transaction(async tx => {
                const where = { userId: user.id };
                // delete: no reason left to keep them
                await tx.address.deleteMany({ where });
                await tx.cartItem.deleteMany({ where });
                await tx.cartDiscount.deleteMany({ where });
                await tx.wishlistItem.deleteMany({ where });
                await tx.stockAlert.deleteMany({ where });
                await tx.deviceToken.deleteMany({ where });
                await tx.passkey.deleteMany({ where });
                await tx.userIdentity.deleteMany({ where });
                await tx.recoveryCode.deleteMany({ where });
                await tx.signInLink.deleteMany({ where });
                await tx.passwordReset.deleteMany({ where });
                await tx.supportNote.deleteMany({ where });
                await tx.loginFailure.deleteMany({ where: { email: user.email } });
                // the record of emails stays (for support and the accountant), without the address
                await tx.email.updateMany({ where, data: { to: "deleted" } });
                // the user row: emptied, not removed. Orders and reviews still point at it; nothing in it identifies anyone.
                // Reviews keep their text and stars, under this name.
                await tx.user.update({
                    where: { id: user.id },
                    data: {
                        email: `deleted-${user.id}@deleted.invalid`,
                        name: "A former customer",
                        passwordHash: null,
                        emailVerifiedAt: null,
                        totpSecret: null,
                        totpEnabledAt: null,
                        totpLastStep: null,
                        notifyOrderUpdates: false,
                        notifyOffers: false,
                        deletedAt: now
                    }
                });
                // orders stay: lines, amounts, tax, and the delivery copy the invoice carries (ask the accountant)
                await audit(tx, null, "account.deleted", "user", user.id, null, null);
            });
            logger.info({ userId: user.id }, "account deleted");
        } catch (err) {
            logger.error({ userId: user.id, message: err.message }, "account deletion failed: will try again");
        }
    }
    return due.length;
}

// Once an hour, the deletions that are due
export function startDeletions() {
    setInterval(() => runDeletions().catch(err => logger.error({ err }, "deletions")), 60 * 60 * 1000).unref();
}
