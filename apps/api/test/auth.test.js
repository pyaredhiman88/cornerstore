import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { signPurposeToken, signToken } from "../src/lib/tokens.js";
import { resetDatabase } from "./helpers.js";

beforeAll(resetDatabase);

describe("signing in", () => {
    it("remembers Maya after she signs in", async () => {
        const agent = request.agent(app);
        await agent.post("/api/v1/auth/login").send({ email: "maya@example.com", password: "sunshine1" });
        const res = await agent.get("/api/v1/me");
        expect(res.status).toBe(200);
        expect(res.body.email).toBe("maya@example.com");
    });

    it("refuses a wrong password without saying which part was wrong", async () => {
        const res = await request(app).post("/api/v1/auth/login").send({ email: "maya@example.com", password: "wrong-password" });
        expect(res.status).toBe(401);
        expect(res.body.error.message).toBe("Email or password is incorrect");
    });

    it("answers 401 to someone who isn't signed in", async () => {
        const res = await request(app).get("/api/v1/me");
        expect(res.status).toBe(401);
    });

    it("refuses a pending two-step token as a session", async () => {
        const maya = await prisma.user.findUnique({ where: { email: "maya@example.com" } });
        const pending = signPurposeToken("two-step", { sub: maya.id, jti: crypto.randomUUID() }, "5m");
        const res = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${pending}`);
        expect(res.status).toBe(401);
        // the same user with a real session token gets in, so the 401 is about the token's purpose
        const ok = await request(app).get("/api/v1/me").set("Authorization", `Bearer ${signToken(maya)}`);
        expect(ok.status).toBe(200);
    });
});
