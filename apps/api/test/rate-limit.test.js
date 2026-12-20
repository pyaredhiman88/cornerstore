import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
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
});
