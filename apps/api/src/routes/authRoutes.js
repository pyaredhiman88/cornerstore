import express from "express";
import { register, login, logout, verifyEmail } from "../controllers/authController.js";
import { validate } from "../middleware/validate.js";
import { authLimit } from "../middleware/rateLimits.js";
import { registerSchema, loginSchema, forgotSchema, resetSchema } from "../schemas/authSchemas.js";
import { requestReset, resetPassword } from "../services/resetService.js";
import { keepAccount } from "../services/privacyService.js";
import { z } from "zod";
import { logger } from "../logger.js";
import { googleRouter } from "./googleRoutes.js";
import { passkeyRouter } from "./passkeyRoutes.js";
import { twoStepRouter } from "./twoStepRoutes.js";
import { linkRouter } from "./linkRoutes.js";

export const authRouter = express.Router();

authRouter.post("/register", authLimit, validate(registerSchema), register);
authRouter.post("/login", authLimit, validate(loginSchema), login);
authRouter.post("/logout", logout);
authRouter.get("/verify-email", verifyEmail);

// The same answer, at the same speed, whether or not the address has an account: the work happens after we answer
authRouter.post("/forgot-password", authLimit, validate(forgotSchema), (req, res) => {
    requestReset(req.valid.email).catch(err => logger.error({ err }, "Password reset request failed"));
    res.json({ message: "If that address has an account, we've sent a link." });
});
authRouter.post("/reset-password", authLimit, validate(resetSchema), async (req, res) => {
    await resetPassword(req.valid.token, req.valid.password);
    res.json({ message: "Your password is changed. Please sign in." });
});
authRouter.use("/google", googleRouter);
authRouter.use("/passkeys", passkeyRouter);
authRouter.use("/two-step", twoStepRouter);
authRouter.use("/link", linkRouter);

// The link in the "your account will be deleted" email: no session (the account is locked); the signed link is the proof
const keepSchema = z.object({ token: z.string().min(10).max(2000) });
authRouter.post("/keep-account", authLimit, validate(keepSchema), async (req, res) => {
    await keepAccount(req.valid.token);
    res.json({ ok: true });
});
