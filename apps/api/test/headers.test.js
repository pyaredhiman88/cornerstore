import { expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { loginAs, resetDatabase } from "./helpers.js";

// The headers helmet sets: the ones we rely on are there, and the framework isn't announced
it("sends the security headers and hides the framework", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["strict-transport-security"]).toContain("max-age=");
    expect(res.headers["x-powered-by"]).toBeUndefined();
});

// One customer's answer, kept by a CDN and handed to the next: it happens when a header is missing
it("never lets anybody keep a personal answer", async () => {
    await resetDatabase();
    const admin = await loginAs("admin@cornerstore.example");
    for (const path of ["/me", "/orders", "/cart", "/wishlist", "/admin/orders"]) {
        const res = await admin.get("/api/v1" + path);
        expect(res.status, path).toBe(200);
        expect(res.headers["cache-control"], path).toContain("no-store");
    }
});
