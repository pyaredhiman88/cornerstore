import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";
import { logger } from "../logger.js";
import { toPublicUser } from "./authService.js";

const identity = sub => ({ provider: "google", providerUserId: sub });

// After the library has checked Google's ID token: who is this?
export async function signInWithGoogle(claims) {
    if (!claims.email_verified) {
        throw new HttpError("Google hasn't verified this email", 401, "EMAIL_NOT_VERIFIED");
    }
    // Someone we know: found by Google's permanent number (sub), never by email
    const known = await prisma.userIdentity.findUnique({
        where: { provider_providerUserId: identity(claims.sub) },
        include: { user: true }
    });
    if (known) return toPublicUser(known.user);

    const existing = await prisma.user.findUnique({ where: { email: claims.email } });
    if (existing && existing.emailVerifiedAt) {
        // Case one: both sides proved the address. Still, link only after the password
        const err = new HttpError("Sign in with your password to connect Google", 409, "LINK_NEEDS_PASSWORD");
        err.pending = { googleSub: claims.sub, email: existing.email };
        throw err;
    }
    if (existing) {
        // Case two: the old account never proved the address. The verified side wins it
        const user = await prisma.user.update({
            where: { id: existing.id },
            data: { passwordHash: null, emailVerifiedAt: new Date(), identities: { create: identity(claims.sub) } }
        });
        logger.warn({ userId: user.id }, "Unverified account claimed by a verified Google sign-in; password cleared");
        return toPublicUser(user);
    }
    // Case three: someone new. Google verified the email, so we mark it verified
    const user = await prisma.user.create({
        data: {
            name: claims.name ?? claims.email,
            email: claims.email,
            emailVerifiedAt: new Date(),
            identities: { create: identity(claims.sub) }
        }
    });
    return toPublicUser(user);
}

export async function linkGoogle(userId, googleSub) {
    await prisma.userIdentity.create({ data: { userId, ...identity(googleSub) } });
}
