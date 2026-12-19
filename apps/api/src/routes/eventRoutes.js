import express from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import { BROWSER_KINDS, recordEvent } from "../services/eventService.js";

// Input from outside, checked like any other: a kind from our list, a path, maybe a product
const eventSchema = z.object({
    kind: z.enum(BROWSER_KINDS),
    page: z.string().startsWith("/").max(200),
    productId: z.number().int().positive().optional(),
    referrer: z.string().max(500).optional()
});

export const eventRouter = express.Router();
eventRouter.post(
    "/",
    express.text({ type: "text/plain" }),
    (req, res, next) => {
        // sendBeacon posts text: read it as JSON before the usual check
        if (typeof req.body === "string") {
            try {
                req.body = JSON.parse(req.body);
            } catch {
                req.body = {};
            }
        }
        next();
    },
    validate(eventSchema),
    async (req, res) => {
        await recordEvent(req, req.valid);
        res.status(204).end();
    }
);
