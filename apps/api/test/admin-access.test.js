import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { loginAs, resetDatabase } from "./helpers.js";
import { listRoutes } from "./routes.js";

const adminRoutes = listRoutes()
    .filter(r => r.path.startsWith("/api/v1/admin"))
    .map(r => ({ method: r.method, path: r.path.replaceAll(":id", "1") }));

let maya, admin;
beforeAll(async () => {
    await resetDatabase();
    maya = await loginAs("maya@example.com");
    admin = await loginAs("admin@cornerstore.example");
});

it("finds the admin routes", () => {
    expect(adminRoutes.length).toBeGreaterThanOrEqual(16);
});

describe.each(adminRoutes)("$method $path", ({ method, path }) => {
    it("refuses someone who isn't signed in", async () => {
        expect((await request(app)[method](path)).status).toBe(401);
    });
    it("refuses a customer", async () => {
        expect((await maya[method](path)).status).toBe(403);
    });
    it("lets the admin through", async () => {
        expect([401, 403]).not.toContain((await admin[method](path)).status);
    });
});
