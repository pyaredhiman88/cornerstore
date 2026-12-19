import express from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { validate } from "../middleware/validate.js";

// The record of a cookie choice: the banner posts every answer here. No account needed, nothing about the person kept.
const consentSchema = z.object({
    consentId: z.uuid(),
    marketing: z.boolean(),
    version: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
export const consentRouter = express.Router();
consentRouter.post("/", validate(consentSchema), async (req, res) => {
    await prisma.consent.create({ data: req.valid });
    res.status(201).json({ ok: true });
});
