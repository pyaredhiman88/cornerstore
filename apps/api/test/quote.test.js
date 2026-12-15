import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDatabase } from "./helpers.js";

beforeAll(resetDatabase);

describe("a guest's cart, priced by the server", () => {
    it("prices every product with the server's own shipping rule", async () => {
        // a mug and a desk lamp: 1200 and 3500, under fifty dollars, so shipping is 500
        const res = await request(app).post("/api/v1/cart/quote").send({ items: [{ productId: 5, quantity: 1 }, { productId: 4, quantity: 1 }] });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ subtotal: 4700, shipping: 500, total: 5200 });
    });

    it("leaves out a product that doesn't exist", async () => {
        const res = await request(app).post("/api/v1/cart/quote").send({ items: [{ productId: 9999, quantity: 1 }] });
        expect(res.body.items).toEqual([]);
    });
});
