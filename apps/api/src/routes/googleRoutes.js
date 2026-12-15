import express from "express";
import * as client from "openid-client";
import { config } from "../config.js";
import { googleConfig } from "../lib/google.js";
import { signInWithGoogle } from "../services/googleService.js";
import { signIn, forClient } from "../controllers/authController.js";
import { keepChallenge, takeChallenge } from "../lib/challenges.js";
import { findUser } from "../services/authService.js";
import { HttpError } from "../lib/HttpError.js";
import { signPurposeToken } from "../lib/tokens.js";
import { logger } from "../logger.js";
import { isOn } from "../services/twoStepService.js";
import crypto from "node:crypto";
import { cookieOptions as sessionCookie } from "../lib/tokens.js";

export const googleRouter = express.Router();

// The torn ticket: state, nonce and the PKCE verifier, kept for ten minutes
// in a cookie page JavaScript can't read
const COOKIE = "google_login";
const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.NODE_ENV === "production",
    maxAge: 10 * 60 * 1000
};

// 1. Send the browser to Google
googleRouter.get("/", async (req, res) => {
    const state = client.randomState();
    const nonce = client.randomNonce();
    const verifier = client.randomPKCECodeVerifier();
    // ?app=1: the phone app opened this page in the system browser, so the journey ends back in the app
    const app = req.query.app === "1";
    res.cookie(COOKIE, JSON.stringify({ state, nonce, verifier, app }), cookieOptions);

    const url = client.buildAuthorizationUrl(await googleConfig(), {
        redirect_uri: config.GOOGLE_REDIRECT_URI,
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256"
    });
    res.redirect(url.href);
});

// 2. Google sends the browser back here with a code
googleRouter.get("/callback", async (req, res) => {
    const saved = JSON.parse(req.cookies[COOKIE] ?? "null");
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
    try {
        if (!saved) throw new Error("No sign-in was started in this browser");
        // One call: compares state, swaps the code using our secret, and checks
        // the ID token's signature, audience, expiry and nonce
        const tokens = await client.authorizationCodeGrant(
            await googleConfig(),
            new URL(req.originalUrl, config.GOOGLE_REDIRECT_URI),
            {
                expectedState: saved.state,
                expectedNonce: saved.nonce,
                pkceCodeVerifier: saved.verifier,
                idTokenExpected: true
            }
        );
        const user = await signInWithGoogle(tokens.claims());
        // The phone: never a token in a link. A one-time code (five minutes, used once) that the app swaps for the token
        if (saved.app) return res.redirect(`cornerstore://app/signed-in?code=${keepChallenge(user.id)}`);
        // Two step on: Google counts as the first step only, exactly like a password
        if (await isOn(user.id)) {
            const pending = signPurposeToken("two-step", { sub: user.id, jti: crypto.randomUUID() }, "5m");
            res.cookie("two_step", pending, { ...sessionCookie, maxAge: 5 * 60 * 1000 });
            return res.redirect(config.CORS_ORIGIN + "/login?step=code");
        }
        signIn(res, user);
        res.redirect(config.CORS_ORIGIN + "/account");
    } catch (err) {
        if (err.code === "LINK_NEEDS_PASSWORD") {
            // Remember who Google said this was, for ten minutes, until they sign in with their password
            res.cookie("google_link", signPurposeToken("link-google", err.pending, "10m"), cookieOptions);
            return res.redirect(saved?.app ? "cornerstore://app/login?error=google-link" : `${config.CORS_ORIGIN}/login?error=google-link`);
        }
        logger.warn({ code: err.code, message: err.message }, "Google sign-in failed");
        res.redirect(saved?.app ? "cornerstore://app/login?error=google-failed" : `${config.CORS_ORIGIN}/login?error=google-failed`);
    }
});

// 3. The phone swaps its one-time code for a session, once. Two step on: Google was only the first step
googleRouter.post("/app", async (req, res) => {
    const userId = takeChallenge(String(req.body.code ?? ""));
    if (!userId) throw new HttpError("Please sign in again", 401, "BAD_CODE");
    const user = await findUser(userId);
    if (await isOn(user.id)) {
        const pending = signPurposeToken("two-step", { sub: user.id, jti: crypto.randomUUID() }, "5m");
        return res.json({ twoStep: true, pending });
    }
    signIn(res, user);
    res.json(forClient(req, user));
});
