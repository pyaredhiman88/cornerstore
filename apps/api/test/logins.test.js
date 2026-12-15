import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { logger } from "../src/logger.js";
import { loginAs, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
const signIn = password => request(app).post("/api/v1/auth/login").send({ email: "maya@example.com", password });

describe("logins under attack", () => {
    it("slows one account down after five failures, even for the right password", async () => {
        for (let n = 1; n <= 5; n++) expect((await signIn("wrong" + n)).status).toBe(401);
        const res = await signIn("sunshine1");
        expect(res.status).toBe(429);
        expect(res.body.error.code).toBe("TOO_MANY_ATTEMPTS");
    });

    it("resets a password once, and signs out the old session", async () => {
        const old = await loginAs("maya@example.com");
        const log = vi.spyOn(logger, "info");
        await request(app).post("/api/v1/auth/forgot-password").send({ email: "maya@example.com" }).expect(200);
        await vi.waitFor(() => expect(log.mock.calls.some(call => call[1] === "Password reset link")).toBe(true));
        const link = log.mock.calls.find(call => call[1] === "Password reset link")[0].link;
        const token = new URL(link).searchParams.get("token");

        const reset = () => request(app).post("/api/v1/auth/reset-password").send({ token, password: "a new password" });
        expect((await reset()).status).toBe(200);
        expect((await reset()).body.error.code).toBe("RESET_EXPIRED");
        expect(await prisma.passwordReset.count()).toBe(0);
        expect((await old.get("/api/v1/me")).status).toBe(401);

        // tokens count time in whole seconds: a new session from the same second would look older than the change
        await new Promise(done => setTimeout(done, 1100));
        expect((await signIn("sunshine1")).status).toBe(401);
        expect((await signIn("a new password")).status).toBe(200);
    });
});
