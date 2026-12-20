import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDatabase } from "./helpers.js";

describe("signing out", () => {
    beforeEach(resetDatabase);

    it("ends the token itself, so a stolen copy stops working too", async () => {
        const res = await request(app).post("/api/v1/auth/login").send({ email: "maya@example.com", password: "sunshine1" });
        const stolen = res.headers["set-cookie"].map(c => c.split(";")[0]).join("; ");
        await request(app).get("/api/v1/me").set("Cookie", stolen).expect(200);
        await request(app).post("/api/v1/auth/logout").set("Cookie", stolen);
        await request(app).get("/api/v1/me").set("Cookie", stolen).expect(401);
    });
});
