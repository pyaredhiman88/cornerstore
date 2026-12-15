import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { authLimit } from "../middleware/rateLimits.js";
import { readPurposeToken } from "../lib/tokens.js";
import { signIn, forClient } from "../controllers/authController.js";
import { HttpError } from "../lib/HttpError.js";
import * as twoStep from "../services/twoStepService.js";
import { newRecoveryCodes, useRecoveryCode } from "../services/recoveryService.js";
import { findUser } from "../services/authService.js";
import { logger } from "../logger.js";

export const twoStepRouter = express.Router();

twoStepRouter.post("/setup", requireUser, async (req, res) => {
    res.json(await twoStep.startSetup(req.user.id));
});

twoStepRouter.post("/enable", requireUser, async (req, res) => {
    await twoStep.enable(req.user.id, req.body.code);
    res.json({ codes: await newRecoveryCodes(req.user.id) });
});

twoStepRouter.post("/disable", requireUser, async (req, res) => {
    await twoStep.disable(req.user.id, req.body.code);
    res.status(204).end();
});

// Sign in, second step: the pending token from the password, plus a code, becomes the real session
twoStepRouter.post("/verify", authLimit, async (req, res) => {
    // the browser's pending token is in a cookie; the phone's comes in the body
    const pending = readPurposeToken("two-step", req.cookies.two_step ?? req.body.pending);
    if (!pending) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    const user = await twoStep.finishSignIn(pending.sub, pending.jti, req.body.code);
    res.clearCookie("two_step");
    signIn(res, user);
    res.json(forClient(req, user));
});

// Lost phone: a recovery code in place of the six digits, once each
twoStepRouter.post("/recover", authLimit, async (req, res) => {
    const pending = readPurposeToken("two-step", req.cookies.two_step);
    if (!pending) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    const left = await useRecoveryCode(pending.sub, req.body.code);
    if (left === null) throw new HttpError("That recovery code didn't work", 401, "BAD_CODE");
    logger.warn({ userId: pending.sub, left }, "Signed in with a recovery code");
    const user = await findUser(pending.sub);
    res.clearCookie("two_step");
    signIn(res, user);
    res.json({ ...user, codesLeft: left });
});

// A fresh set of ten: the old ones stop working
twoStepRouter.post("/recovery-codes", requireUser, async (req, res) => {
    res.json({ codes: await newRecoveryCodes(req.user.id) });
});
