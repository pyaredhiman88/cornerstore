import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Everything: plenty for a person using the shop, a ceiling for a script
export const generalLimit = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 300,
    // counted in production only: in development and tests, our own storefront server and test suites are one address
    // making hundreds of requests a minute
    skip: () => config.NODE_ENV !== "production",
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many requests, please try again later" } }
});

// Anything that checks a secret: ten failed attempts per window (a successful sign in doesn't count)
export const authLimit = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts, please try again later" } }
});

// Uploads: every one is a file we open and store. Counted per account (both routes need a sign in), in every environment
export const uploadLimit = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 30,
    keyGenerator: req => "user:" + req.user.id,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_UPLOADS", message: "Too many uploads, please try again later" } }
});

// Exports: every one reads all of an account's orders and lines. Nobody needs more than a few a window.
// Counted per account (the route needs a sign in), in every environment
export const exportLimit = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    keyGenerator: req => "user:" + req.user.id,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_EXPORTS", message: "Too many exports, please try again later" } }
});