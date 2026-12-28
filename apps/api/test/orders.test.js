import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import request from "supertest";
import { app } from "../src/app.js";
import { loginAs, resetDatabase } from "./helpers.js";
import { csvCell } from "../src/lib/csv.js";

beforeEach(resetDatabase);

// The tax service is another company: these tests don't call it. It answers "no tax here" for every line,
// so the totals below are the same as before tax existed. (The tax itself is checked against Stripe's sandbox.)
vi.mock("../src/lib/tax.js", () => ({
    calculateTax: async ({ lines }) => ({
        calculationId: "taxcalc_test", shippingTax: 0, tax: 0,
        lines: lines.map(l => ({ productId: l.productId, taxCents: 0, rate: "0.0", region: "GB" }))
    })
}));

const BACKPACK = 3, SNEAKERS = 6;
const MAYA_ADDRESS = 1, SAM_ADDRESS = 2;

describe("orders", () => {
    it("an order sent twice with one Idempotency-Key is placed once, and both answers are the same", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        const send = () => maya.post("/api/v1/orders").set("Idempotency-Key", "checkout-7f3a").send({ addressId: MAYA_ADDRESS, expectedTotal: 7000 });
        const first = await send(), second = await send();
        expect(first.status).toBe(201);
        expect(second.status).toBe(201);
        expect(second.body.id).toBe(first.body.id);
        expect(await prisma.order.count({ where: { userId: 1, status: "pending", items: { some: { productId: SNEAKERS } } } })).toBe(1);
    });

    it("two racing requests with one key place one order", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        const send = () => maya.post("/api/v1/orders").set("Idempotency-Key", "checkout-race").send({ addressId: MAYA_ADDRESS, expectedTotal: 7000 });
        // who wins depends on timing: the loser gets the winner's answer, or a 409 if the winner hasn't answered yet
        const answers = (await Promise.all([send(), send()])).map(r => r.status);
        expect(answers).toContain(201);
        for (const status of answers) expect([201, 409]).toContain(status);
        expect(await prisma.order.count({ where: { userId: 1, status: "pending", items: { some: { productId: SNEAKERS } } } })).toBe(1);
    });

    it("a repeat that arrives while the first is still running is told to wait", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        // the first request's row: written, not answered yet
        await prisma.idempotencyKey.create({ data: { userId: 1, key: "checkout-busy" } });
        const before = await prisma.order.count();
        const res = await maya.post("/api/v1/orders").set("Idempotency-Key", "checkout-busy").send({ addressId: MAYA_ADDRESS, expectedTotal: 7000 });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("IN_PROGRESS");
        expect(await prisma.order.count()).toBe(before);
    });

    it("refuses a price sent by the client", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000, priceCents: 100 });
        expect(res.status).toBe(422);
        expect(res.body.error.message).toContain("priceCents");
    });

    it("refuses an order when the browser's total is made up", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 100 });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("PRICE_CHANGED");
    });

    it("hides other people's orders", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.get("/api/v1/orders/3");   // Sam's order in the seed
        expect(res.status).toBe(404);
    });

    it("sells the last pair of sneakers only once", async () => {
        const maya = await loginAs("maya@example.com");
        const sam = await loginAs("sam@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        await sam.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });

        const first = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 7000 });
        const second = await sam.post("/api/v1/orders").send({ addressId: SAM_ADDRESS, expectedTotal: 7000 });
        expect(first.status).toBe(201);
        expect(second.status).toBe(409);
        expect(second.body.error.code).toBe("OUT_OF_STOCK");

        const sneakers = await prisma.product.findUnique({ where: { id: SNEAKERS } });
        expect(sneakers.stock).toBe(0);
    });

    it("never double-sells when two orders arrive at the same moment", async () => {
        const maya = await loginAs("maya@example.com");
        const sam = await loginAs("sam@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        await sam.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });

        const results = await Promise.all([
            maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 7000 }),
            sam.post("/api/v1/orders").send({ addressId: SAM_ADDRESS, expectedTotal: 7000 })
        ]);
        expect(results.map(r => r.status).sort()).toEqual([201, 409]);
        expect((await prisma.product.findUnique({ where: { id: SNEAKERS } })).stock).toBe(0);
    });
});

describe("orders with a discount code", () => {
    const MAYAS_PAID_ORDER = 2;

    it("stores WELCOME10 on the order, charges the discounted total and clears the code from the cart", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        // Worked out by hand: 4500 subtotal, 450 off, 500 shipping because the subtotal is under 5000
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 4550 });
        expect(res.status).toBe(201);
        expect(res.body.total).toBe(4550);
        const order = await prisma.order.findUnique({ where: { id: res.body.id } });
        expect(order).toMatchObject({ totalCents: 4550, discountCode: "WELCOME10", discountPercent: 10, discountCents: 450 });
        expect(await prisma.cartDiscount.count({ where: { userId: 1 } })).toBe(0);
    });

    it("refuses the full price when a code is in the cart", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000 });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("PRICE_CHANGED");
    });

    it("refuses the order when the code in the cart has expired since it was applied, and places nothing", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        await prisma.discountCode.update({ where: { code: "WELCOME10" }, data: { expiresAt: new Date(Date.now() - 60_000) } });
        const before = await prisma.order.count();
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000 });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("DISCOUNT_PROBLEM");
        expect(res.body.error.message).toBe("Discount code WELCOME10: Expired. Remove it to continue.");
        expect(await prisma.order.count()).toBe(before);
        // all or none: the backpack's stock is untouched and the cart still holds its line and its code
        expect((await prisma.product.findUnique({ where: { id: BACKPACK } })).stock).toBe(10);
        expect(await prisma.cartDiscount.count({ where: { userId: 1 } })).toBe(1);
    });

    it("refuses the order when the code has been used on another order since it was applied", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        await prisma.order.update({ where: { id: MAYAS_PAID_ORDER }, data: { discountCode: "WELCOME10" } });
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 4550 });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("DISCOUNT_PROBLEM");
        expect(res.body.error.message).toBe("Discount code WELCOME10: Already used. Remove it to continue.");
    });

    it("stores no discount on an order placed without a code", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        const res = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000 });
        const order = await prisma.order.findUnique({ where: { id: res.body.id } });
        expect(order).toMatchObject({ totalCents: 5000, discountCode: null, discountPercent: null, discountCents: 0 });
    });

    it("exports only the customer's own orders as a CSV download", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.get("/api/v1/orders/export.csv");
        expect(res.status).toBe(200);
        expect(res.headers["content-type"]).toMatch(/^text\/csv/);
        expect(res.headers["content-disposition"]).toContain("attachment");
        expect(res.headers["cache-control"]).toContain("no-store");
        const rows = res.text.trimEnd().split("\r\n").map(r => r.split(","));
        expect(rows[0]).toEqual(["order_id", "placed_at", "status", "product", "quantity", "unit_price", "line_total", "order_total"]);
        // Maya's two orders, three lines; nothing of Sam's order 3
        expect(rows.slice(1).map(r => [r[0], r[2], r[3], r[4], r[5], r[6], r[7]])).toEqual([
            ["1", "pending", "Backpack", "1", "45.00", "45.00", "50.00"],
            ["2", "paid", "Backpack", "1", "45.00", "45.00", "69.00"],
            ["2", "paid", "Coffee Mug", "2", "12.00", "24.00", "69.00"]
        ]);
    });

    it("refuses the CSV export without a sign-in", async () => {
        const res = await request(app).get("/api/v1/orders/export.csv");
        expect(res.status).toBe(401);
    });

    // Sam, not Maya: the limiter's count lasts the whole file, and the export test above signs in as Maya
    it("refuses the eleventh CSV export in a window", async () => {
        const sam = await loginAs("sam@example.com");
        for (let n = 1; n <= 10; n++) expect((await sam.get("/api/v1/orders/export.csv")).status).toBe(200);
        const res = await sam.get("/api/v1/orders/export.csv");
        expect(res.status).toBe(429);
        expect(res.body.error.code).toBe("TOO_MANY_EXPORTS");
        expect(res.headers["retry-after"]).toBeDefined();
    });

    it("quotes CSV cells and defuses spreadsheet formulas", () => {
        expect(csvCell('Mug, "large"')).toBe('"Mug, ""large"""');
        expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
        expect(csvCell("-5")).toBe("'-5");
        expect(csvCell(-5)).toBe("-5");
        expect(csvCell(null)).toBe("");
    });
});
