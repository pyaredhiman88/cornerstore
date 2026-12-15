import express from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { validate } from "../middleware/validate.js";

// Only what we need to know where the shop feels slow. No user, no IP address, no cookie
const vitalSchema = z.object({
    name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB"]),
    value: z.number().nonnegative().max(600000),
    rating: z.enum(["good", "needs-improvement", "poor"]),
    page: z.string().startsWith("/").max(200)
});

export const vitalRouter = express.Router();

vitalRouter.post("/", validate(vitalSchema), async (req, res) => {
    await prisma.webVital.create({ data: req.valid });
    res.status(204).end();
});
