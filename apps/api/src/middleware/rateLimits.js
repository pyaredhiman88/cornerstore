import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { config } from "../config.js";
import { stateRedis } from "../lib/redis.js";
import { HttpError } from "../lib/HttpError.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// One count for all our copies, in Redis. With no Redis, the package counts in this process's memory.
// Redis away: let the request through (browsing). Sign in refuses instead (authLimit), and keeps its own brake per account.
const shared = name => ({
    store: stateRedis ? new RedisStore({ prefix: `limit:${name}:`, sendCommand: (...args) => stateRedis.sendCommand(args) }) : undefined,
    passOnStoreError: true
});

// Everything: plenty for a person using the shop, a ceiling for a script
export const generalLimit = rateLimit({
    ...shared("general"),
    windowMs: FIFTEEN_MINUTES,
    limit: 300,
    // counted in production only: in development and tests, our own storefront server and test suites are one address
    // making hundreds of requests a minute
    skip: () => config.NODE_ENV !== "production",
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many requests, please try again later" } }
});

// Redis away, and this limiter refuses instead (28.13): "try again shortly", not a silent pass. Found by stopping Redis on
// purpose: every wrong password got through, from one address, across as many accounts as anyone cared to try
export const failClosed = limiter => (req, res, next) =>
    limiter(req, res, err => next(err && new HttpError("Please try again shortly", 503, "TRY_AGAIN")));

// Anything that checks a secret: ten failed attempts per window (a successful sign in doesn't count). Fails closed
export const authLimit = failClosed(rateLimit({
    ...shared("auth"),
    passOnStoreError: false,
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many attempts, please try again later" } }
}));

// Uploads: every one is a file we open and store. Counted per account (both routes need a sign in), in every environment
export const uploadLimit = rateLimit({
    ...shared("upload"),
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
    ...shared("export"),
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    keyGenerator: req => "user:" + req.user.id,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_EXPORTS", message: "Too many exports, please try again later" } }
});
