import bcrypt from "bcrypt";
import { prisma } from "../db.js";
import { accountClosing } from "../middleware/requireUser.js";
import { config } from "../config.js";
import { HttpError } from "../lib/HttpError.js";
import { codesLeft } from "./recoveryService.js";

// The only fields of a user that ever leave the server
export function toPublicUser(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function registerUser({ name, email, password }) {
    const passwordHash = await bcrypt.hash(password, 12);
    try {
        const user = await prisma.user.create({ data: { name, email, passwordHash, termsVersion: config.TERMS_VERSION } });
        return toPublicUser(user);
    } catch (err) {
        // P2002: the unique rule on email said no
        if (err.code === "P2002") {
            throw new HttpError("An account with this email already exists", 409, "EMAIL_TAKEN");
        }
        throw err;
    }
}

// A real hash, so an unknown email takes as long as a wrong password
const DUMMY_HASH = await bcrypt.hash("not anybody's password", 12);

export async function loginUser({ email, password }) {
    const failure = await prisma.loginFailure.findUnique({ where: { email } });
    if (failure?.blockedUntil > new Date()) {
        throw new HttpError("Too many attempts for this account. Please wait a few minutes.", 429, "TOO_MANY_ATTEMPTS");
    }
    const user = await prisma.user.findUnique({ where: { email } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (ok) await prisma.loginFailure.deleteMany({ where: { email } });
    if (!user || !ok) {
        await countFailure(email);
        throw new HttpError("Email or password is incorrect", 401, "BAD_CREDENTIALS");
    }
    if (user.deletionRequestedAt) throw accountClosing();
    return toPublicUser(user);
}

export async function findUser(id) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new HttpError("Please sign in", 401, "NOT_SIGNED_IN");
    return toPublicUser(user);
}

export async function updateProfile(id, { name }) {
    return toPublicUser(await prisma.user.update({ where: { id }, data: { name } }));
}

export async function confirmEmail(id) {
    await prisma.user.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
}

// How can this customer get in? For the security page
export async function signInMethods(id) {
    const user = await prisma.user.findUnique({ where: { id }, include: { identities: true } });
    return {
        email: user.email,
        emailVerified: user.emailVerifiedAt !== null,
        password: user.passwordHash !== null,
        google: user.identities.some(i => i.provider === "google"),
        twoStep: user.totpEnabledAt !== null,
        recoveryCodesLeft: await codesLeft(id)
    };
}

// Never remove the last way in: a password or a passkey must be left after Google goes
export async function disconnectGoogle(id) {
    const user = await prisma.user.findUnique({ where: { id }, include: { passkeys: true } });
    if (!user.passwordHash && user.passkeys.length === 0) {
        throw new HttpError("Set a password before you disconnect Google, or you'd have no way in", 409, "LAST_WAY_IN");
    }
    await prisma.userIdentity.deleteMany({ where: { userId: id, provider: "google" } });
}

// Five free tries, then one minute, two, four... never more than fifteen. Slowed down, never frozen.
async function countFailure(email) {
    const { count } = await prisma.loginFailure.upsert({ where: { email }, create: { email, count: 1 }, update: { count: { increment: 1 } } });
    if (count < 5) return;
    const minutes = Math.min(2 ** (count - 5), 15);
    await prisma.loginFailure.update({ where: { email }, data: { blockedUntil: new Date(Date.now() + minutes * 60 * 1000) } });
}
