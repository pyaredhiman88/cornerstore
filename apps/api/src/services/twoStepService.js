import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";
import { prisma } from "../db.js";
import { encrypt, decrypt } from "../lib/secretBox.js";
import { HttpError } from "../lib/HttpError.js";
import { toPublicUser } from "./authService.js";

export async function isOn(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    return user.totpEnabledAt !== null;
}

// Switching on, step 1: a new secret, shared once as a QR code. Not enabled yet.
export async function startSetup(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user.totpEnabledAt) throw new HttpError("Two step sign in is already on", 409, "ALREADY_ON");
    const secret = generateSecret();
    await prisma.user.update({ where: { id: userId }, data: { totpSecret: encrypt(secret) } });
    const uri = generateURI({ issuer: "Cornerstore", label: user.email, secret });
    return { qr: await QRCode.toDataURL(uri) };
}

// Rules two and three: one step of clock drift either way, and never a time step we already accepted
async function checkCode(user, code) {
    if (!user.totpSecret || !/^\d{6}$/.test(code ?? "")) return false;
    const result = await verify({
        secret: decrypt(user.totpSecret),
        token: code,
        epochTolerance: 30,
        afterTimeStep: user.totpLastStep ?? undefined
    });
    if (!result.valid) return false;
    await prisma.user.update({ where: { id: user.id }, data: { totpLastStep: result.timeStep } });
    return true;
}

// Switching on, step 2: prove the app works by typing its current code
export async function enable(userId, code) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!(await checkCode(user, code))) {
        throw new HttpError("That code didn't match. Try the newest one.", 400, "BAD_CODE");
    }
    await prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: new Date() } });
}

// Rule four: switching it off needs a code too
export async function disable(userId, code) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!(await checkCode(user, code))) throw new HttpError("That code didn't match", 400, "BAD_CODE");
    await prisma.user.update({
        where: { id: userId },
        data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null }
    });
}

// Rule one: five wrong codes and this pending sign in is cancelled
const attempts = new Map();
export async function finishSignIn(userId, pendingId, code) {
    const tries = (attempts.get(pendingId) ?? 0) + 1;
    attempts.set(pendingId, tries);
    if (tries > 5) throw new HttpError("Too many wrong codes. Start again with your password.", 429, "TOO_MANY_CODES");
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.totpEnabledAt || !(await checkCode(user, code))) {
        throw new HttpError("That code didn't match", 401, "BAD_CODE");
    }
    attempts.delete(pendingId);
    return toPublicUser(user);
}
