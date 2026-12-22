import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import os from "node:os";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";

// What Kubernetes asks each copy. Ready: can it serve (its database included)? Alive: is the process working at all?
describe("the health checks", () => {
    it("says alive without asking the database, so a database outage never restarts every copy", async () => {
        const spy = vi.spyOn(prisma, "$queryRaw").mockRejectedValue(new Error("database down"));
        await request(app).get("/api/livez").expect(200, { ok: true });
        await request(app).get("/api/healthz").expect(503);
        spy.mockRestore();
    });

    it("names the copy that answered", async () => {
        const res = await request(app).get("/api/livez");
        expect(res.headers["x-copy"]).toBe(os.hostname());
    });
});
