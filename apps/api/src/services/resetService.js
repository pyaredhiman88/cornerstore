import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { HttpError } from "../lib/HttpError.js";
import { sendResetLink } from "./emailService.js";
import { enqueueResetLink } from "../queues/email.js";

const THIRTY_MINUTES = 30 * 60 * 1000;
const hash = token => crypto.createHash("sha256").update(token).digest("hex");
const expired = () => new HttpError("This link has expired. Please ask for a new one.", 400, "RESET_EXPIRED");

// Ask for a reset: a random token, stored only as a hash, thirty minutes, and a new one cancels the old
export async function requestReset(email) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;
    // only the id goes on the queue: the link holds a secret, so the worker makes it, at the moment it sends
    await enqueueResetLink(user.id);
}

// The job: a fresh link, and the email that carries it
export async function sendResetFor(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) return;
    await prisma.passwordReset.deleteMany({ where: { userId: user.id } });
    const token = crypto.randomBytes(32).toString("base64url");
    await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + THIRTY_MINUTES) } });
    // the link's host comes from our settings, never from the request. It goes by email; on our laptops, into the log too.
    const link = `${config.CORS_ORIGIN}/reset-password?token=${token}`;
    await sendResetLink(user, link);
    if (config.NODE_ENV !== "production") logger.info({ link }, "Password reset link");
}

// Use it once: deleting the row is what uses it up, so a second use at the same moment finds nothing
export async function resetPassword(token, password) {
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: hash(token) } });
    if (!reset || reset.expiresAt < new Date()) throw expired();
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async tx => {
        const { count } = await tx.passwordReset.deleteMany({ where: { id: reset.id } });
        if (count === 0) throw expired();
        await tx.user.update({ where: { id: reset.userId }, data: { passwordHash, passwordChangedAt: new Date() } });
    });
    // no email yet: this is where "your password was changed, if that wasn't you, contact us" goes
    logger.info({ userId: reset.userId }, "Password changed");
}
