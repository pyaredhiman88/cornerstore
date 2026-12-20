import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { keepChallenge, takeChallenge } from "../lib/challenges.js";
import { signIn } from "../controllers/authController.js";
import * as passkeys from "../services/passkeyService.js";

export const passkeyRouter = express.Router();

const COOKIE = "passkey_challenge";
const cookieOptions = { httpOnly: true, sameSite: "strict", maxAge: 5 * 60 * 1000 };
const remember = async (res, options) => res.cookie(COOKIE, await keepChallenge(options.challenge), cookieOptions);
const recall = (req, res) => { res.clearCookie(COOKIE); return takeChallenge(req.cookies[COOKIE]); };

// 1. Registration options (signed in)
passkeyRouter.post("/register/options", requireUser, async (req, res) => {
    const options = await passkeys.registrationOptions(req.user.id);
    await remember(res, options);
    res.json(options);
});

// 2. Registration verify
passkeyRouter.post("/register/verify", requireUser, async (req, res) => {
    await passkeys.addPasskey(req.user.id, req.body, await recall(req, res));
    res.status(201).json(await passkeys.listPasskeys(req.user.id));
});

// 3. Sign in options (nobody is signed in yet)
passkeyRouter.post("/signin/options", async (req, res) => {
    const options = await passkeys.signInOptions();
    await remember(res, options);
    res.json(options);
});

// 4. Sign in verify: then our own cookie, the same as every other door
passkeyRouter.post("/signin/verify", async (req, res) => {
    const user = await passkeys.signInWithPasskey(req.body, await recall(req, res));
    signIn(res, user);
    res.json(user);
});
