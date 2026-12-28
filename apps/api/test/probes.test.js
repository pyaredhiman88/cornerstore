import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import os from "node:os";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { generalLimit } from "../src/middleware/rateLimits.js";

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

it("answers the health checks before the rate limit, so frequent checks are never refused", () => {
    const names = app.router.stack.map(layer => layer.route?.path ?? layer.name);
    const limit = app.router.stack.findIndex(layer => layer.handle === generalLimit);
    expect(limit).toBeGreaterThan(-1);
    for (const path of ["/api/livez", "/api/healthz"]) expect(names.indexOf(path), path).toBeLessThan(limit);
});
