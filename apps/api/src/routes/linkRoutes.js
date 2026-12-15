// Sign in links by email. Be honest about this door: a link is exactly as strong as the customer's email account, and no stronger.
// Whoever can read their inbox can sign in. That's fine for a shop; it wouldn't be enough for a bank. So: a random token, stored only
// as a hash, fifteen minutes, used once, the same answer whether or not the email has an account, and two step still applies.
// Decision (exercise question): the link works in any browser. Tying it to the asking browser breaks the common "ask on the laptop,
// open on the phone" case, and the token is already random, short-lived and single-use.
import express from "express";
import crypto from "node:crypto";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { signIn } from "../controllers/authController.js";
import { signPurposeToken, cookieOptions } from "../lib/tokens.js";
import { isOn } from "../services/twoStepService.js";
import { toPublicUser } from "../services/authService.js";
import { authLimit } from "../middleware/rateLimits.js";

export const linkRouter = express.Router();
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const hash = token => crypto.createHash("sha256").update(token).digest("hex");

// 1-3. Ask for a link. The answer never says whether the address has an account.
linkRouter.post("/", authLimit, async (req, res) => {
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
        // a new link cancels the older unused ones for this person
        await prisma.signInLink.deleteMany({ where: { userId: user.id, usedAt: null } });
        const token = crypto.randomBytes(32).toString("base64url");
        await prisma.signInLink.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + FIFTEEN_MINUTES) } });
        // no email sending yet: the link goes in the server log
        if (config.NODE_ENV !== "production") logger.info({ link: `${req.protocol}://${req.get("host")}/api/v1/auth/link/${token}` }, "Sign in link");
    }
    res.json({ message: "If that address has an account, we've sent a link." });
});

// 4-6. Follow the link: hash, find, in date, unused; then mark it used and sign in (or the pending token, with two step on)
linkRouter.get("/:token", async (req, res) => {
    const link = await prisma.signInLink.findUnique({ where: { tokenHash: hash(req.params.token) }, include: { user: true } });
    if (!link || link.usedAt || link.expiresAt < new Date()) return res.redirect(config.CORS_ORIGIN + "/login?error=old-link");
    const { count } = await prisma.signInLink.updateMany({ where: { id: link.id, usedAt: null }, data: { usedAt: new Date() } });
    if (count === 0) return res.redirect(config.CORS_ORIGIN + "/login?error=old-link");
    if (await isOn(link.userId)) {
        const pending = signPurposeToken("two-step", { sub: link.userId, jti: crypto.randomUUID() }, "5m");
        res.cookie("two_step", pending, { ...cookieOptions, maxAge: 5 * 60 * 1000 });
        return res.redirect(config.CORS_ORIGIN + "/login?step=code");
    }
    signIn(res, toPublicUser(link.user));
    res.redirect(config.CORS_ORIGIN + "/account");
});
