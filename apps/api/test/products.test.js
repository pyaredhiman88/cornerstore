import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDatabase } from "./helpers.js";

beforeAll(resetDatabase);

describe("products", () => {
    it("lists products", async () => {
        const res = await request(app).get("/api/v1/products");
        expect(res.status).toBe(200);
        expect(res.body.items).toHaveLength(6);
    });

    it("returns 404 for a product that doesn't exist", async () => {
        const res = await request(app).get("/api/v1/products/9999");
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("shows the first page for a page number that isn't a number", async () => {
        const res = await request(app).get("/api/v1/products?page=banana");
        expect(res.status).toBe(200);
        expect(res.body.page).toBe(1);
    });
});
