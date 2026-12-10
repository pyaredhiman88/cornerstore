import express from "express";
import { register, login, logout, verifyEmail } from "../controllers/authController.js";
import { validate } from "../middleware/validate.js";
import { registerSchema, loginSchema } from "../schemas/authSchemas.js";
import { googleRouter } from "./googleRoutes.js";
import { passkeyRouter } from "./passkeyRoutes.js";
import { twoStepRouter } from "./twoStepRoutes.js";
import { linkRouter } from "./linkRoutes.js";

export const authRouter = express.Router();

authRouter.post("/register", validate(registerSchema), register);
authRouter.post("/login", validate(loginSchema), login);
authRouter.post("/logout", logout);
authRouter.get("/verify-email", verifyEmail);
authRouter.use("/google", googleRouter);
authRouter.use("/passkeys", passkeyRouter);
authRouter.use("/two-step", twoStepRouter);
authRouter.use("/link", linkRouter);
