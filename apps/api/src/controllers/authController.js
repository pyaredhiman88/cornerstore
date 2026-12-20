import { registerUser, loginUser, confirmEmail } from "../services/authService.js";
import { linkGoogle } from "../services/googleService.js";
import { isOn } from "../services/twoStepService.js";
import crypto from "node:crypto";
import { COOKIE, signToken, cookieOptions, signPurposeToken, readPurposeToken } from "../lib/tokens.js";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { endSession } from "../lib/sessions.js";
import { tokenFrom } from "../middleware/requireUser.js";
import { securityEvent } from "../lib/securityEvent.js";

export function signIn(res, user) {
    res.cookie(COOKIE, signToken(user), cookieOptions);
}

// The phone app has no cookie jar: it sends X-Client: mobile and gets the token in the body too. Browsers never do.
export function forClient(req, user) {
    return req.get("X-Client") === "mobile" ? { ...user, token: signToken(user) } : user;
}

export async function register(req, res) {
    const user = await registerUser(req.valid);
    // Email sending comes later in the course: for now the confirmation link goes in the server log
    const token = signPurposeToken("verify-email", { sub: user.id }, "1d");
    const link = `${req.protocol}://${req.get("host")}/api/v1/auth/verify-email?token=${token}`;
    if (config.NODE_ENV !== "production") logger.info({ link }, "Email confirmation link");
    signIn(res, user);
    res.status(201).json(forClient(req, user));
}

export async function login(req, res) {
    let user;
    try {
        user = await loginUser(req.valid);
    } catch (err) {
        securityEvent(req, "login.failed", { email: req.valid.email });
        throw err;
    }
    if (user.role === "admin") securityEvent(req, "login.admin", { userId: user.id });
    // Two step on: the password earns only a pending token, good for five minutes and one job
    if (await isOn(user.id)) {
        const pending = signPurposeToken("two-step", { sub: user.id, jti: crypto.randomUUID() }, "5m");
        res.cookie("two_step", pending, { ...cookieOptions, maxAge: 5 * 60 * 1000 });
        // the phone has no cookie jar either: it gets the pending token in the body, and sends it back with the code
        if (req.get("X-Client") === "mobile") return res.json({ twoStep: true, pending });
        return res.json({ twoStep: true });
    }
    // Back from Google with the email of a verified account: link now that the password is proved too
    const pending = readPurposeToken("link-google", req.cookies.google_link);
    if (pending && pending.email === user.email) {
        await linkGoogle(user.id, pending.googleSub);
        res.clearCookie("google_link", { ...cookieOptions, maxAge: undefined });
    }
    signIn(res, user);
    res.json(forClient(req, user));
}

export async function verifyEmail(req, res) {
    const payload = readPurposeToken("verify-email", req.query.token);
    if (!payload) return res.redirect(config.CORS_ORIGIN + "/login?error=bad-link");
    await confirmEmail(payload.sub);
    res.redirect(config.CORS_ORIGIN + "/account?verified=1");
}

export async function logout(req, res) {
    await endSession(tokenFrom(req));
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
    res.status(204).end();
}
