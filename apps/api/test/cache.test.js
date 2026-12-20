import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { cacheRedis } from "../src/lib/redis.js";
import { loginAs, resetDatabase } from "./helpers.js";

// A real Redis, like the real PostgreSQL: a pretend cache that always misses would pass every test here
describe.skipIf(!cacheRedis)("the catalogue cache", () => {
    beforeEach(async () => {
        await resetDatabase();
        await cacheRedis.flushDb();
    });
    afterAll(() => cacheRedis.destroy());

    const mugInList = async () => {
        const res = await request(app).get("/api/v1/products?sort=price");
        return res.body.items.find(p => p.name === "Coffee Mug");
    };

    it("shows a new price at once, on the list and on the product", async () => {
        const admin = await loginAs("admin@cornerstore.example");
        const before = await mugInList();
        await request(app).get(`/api/v1/products/${before.id}`);
        await admin.patch(`/api/v1/admin/products/${before.id}`).send({ price: before.price + 100 }).expect(200);
        expect((await mugInList()).price).toBe(before.price + 100);
        const product = await request(app).get(`/api/v1/products/${before.id}`);
        expect(product.body.price).toBe(before.price + 100);
    });

    it("a delivery puts \"In stock\" back at once", async () => {
        const admin = await loginAs("admin@cornerstore.example");
        const { id } = await mugInList();
        const count = n => admin.post(`/api/v1/admin/products/${id}/stock`).send(n).expect(r => expect(r.status).toBeLessThan(300));
        await count({ reason: "damaged", change: -30 });
        expect((await mugInList()).stockLabel).toBe("Out of stock");
        await count({ reason: "delivery", change: 40 });
        expect((await mugInList()).stockLabel).toBe("In stock");
    });

    it("answers from the copy, so a change behind our back isn't seen", async () => {
        const before = await mugInList();
        await prisma.product.update({ where: { id: before.id }, data: { priceCents: 1 } });
        expect((await mugInList()).price).toBe(before.price);
    });

    it("the cart reads the real price, whatever the cache says", async () => {
        const before = await mugInList();
        await request(app).get(`/api/v1/products/${before.id}`);
        await prisma.product.update({ where: { id: before.id }, data: { priceCents: 1300 } });
        const maya = await loginAs("maya@example.com");
        const cart = await maya.put(`/api/v1/cart/items/${before.id}`).send({ quantity: 1 });
        expect(cart.body.items.find(i => i.productId === before.id).price).toBe(1300);
    });

    it("different questions never share an answer", async () => {
        const ask = async q => (await request(app).get("/api/v1/products").query(q)).body.total;
        const all = await ask({});
        expect(await ask({ q: "mug" })).toBeLessThan(all);
        expect(await ask({ q: "mug&page=1" })).toBe(0);
    });
});
