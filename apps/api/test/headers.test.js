import { expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

// The headers helmet sets: the ones we rely on are there, and the framework isn't announced
it("sends the security headers and hides the framework", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["strict-transport-security"]).toContain("max-age=");
    expect(res.headers["x-powered-by"]).toBeUndefined();
});
