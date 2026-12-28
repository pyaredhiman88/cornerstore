import { describe, it, expect, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import { rateLimit } from "express-rate-limit";
import { app } from "../src/app.js";
import { failClosed } from "../src/middleware/rateLimits.js";
import { resetDatabase } from "./helpers.js";

describe("rate limits", () => {
    beforeEach(resetDatabase);

    it("refuses the eleventh failed sign in", async () => {
        const attempt = n => request(app).post("/api/v1/auth/login").send({ email: `someone${n}@example.com`, password: "wrong" });
        for (let n = 1; n <= 10; n++) expect((await attempt(n)).status).toBe(401);
        const res = await attempt(11);
        expect(res.status).toBe(429);
        expect(res.headers["retry-after"]).toBeDefined();
    });

    // 28.13: the counts live in Redis; with Redis away, signing in is refused, not let through unlimited
    it("refuses with 503 when the counts can't be reached", async () => {
        const broken = { increment: async () => { throw new Error("The client is offline"); }, decrement: async () => { }, resetKey: async () => { } };
        const limited = express().post("/", failClosed(rateLimit({ store: broken, limit: 10, passOnStoreError: false })), (req, res) => res.send("checked"))
            .use((err, req, res, next) => res.status(err.status ?? 500).json({ error: { code: err.code } }));
        const res = await request(limited).post("/");
        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe("TRY_AGAIN");
    });
});
