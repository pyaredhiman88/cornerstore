import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { loginAs, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);

const BACKPACK = 3;
const MAYAS_PAID_ORDER = 2;

// The seed has only one good code, so tests that need a second one add it here
async function addCode(code, percent, extra = {}) {
    await prisma.discountCode.create({ data: { code, percent, ...extra } });
}

describe("cart discount codes", () => {
    it("applies WELCOME10 and takes ten percent off Maya's cart", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        const res = await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        expect(res.status).toBe(200);
        // Worked out by hand: 4500 subtotal, 450 off, 500 shipping because the subtotal is under 5000
        expect(res.body.subtotal).toBe(4500);
        expect(res.body.discount).toEqual({ code: "WELCOME10", percent: 10, problem: null, amount: 450 });
        expect(res.body.shipping).toBe(500);
        expect(res.body.total).toBe(4550);
    });

    it("accepts a code typed in lower case with spaces around it", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "  welcome10 " });
        expect(res.status).toBe(200);
        expect(res.body.discount.code).toBe("WELCOME10");
    });

    it("replaces the first code when a second one is applied, so the cart holds only one", async () => {
        await addCode("SPRING15", 15);
        const maya = await loginAs("maya@example.com");
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        const res = await maya.put("/api/v1/cart/discount").send({ code: "SPRING15" });
        expect(res.status).toBe(200);
        expect(res.body.discount.code).toBe("SPRING15");
        expect(await prisma.cartDiscount.count({ where: { userId: 1 } })).toBe(1);
    });

    it("refuses OLD20 because it has expired", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "OLD20" });
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("DISCOUNT_EXPIRED");
    });

    it("refuses a code that doesn't exist", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "NOPE99" });
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("DISCOUNT_NOT_FOUND");
    });

    it("treats a switched-off code exactly like one that doesn't exist", async () => {
        await addCode("RETIRED5", 5, { isActive: false });
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "RETIRED5" });
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("DISCOUNT_NOT_FOUND");
        expect(res.body.error.message).toBe("No such discount code");
    });

    it("refuses a code the customer has already used on an order", async () => {
        await prisma.order.update({ where: { id: MAYAS_PAID_ORDER }, data: { discountCode: "WELCOME10" } });
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("DISCOUNT_ALREADY_USED");
    });

    it("still lets another customer use a code that someone else has already used", async () => {
        await prisma.order.update({ where: { id: MAYAS_PAID_ORDER }, data: { discountCode: "WELCOME10" } });
        const sam = await loginAs("sam@example.com");
        const res = await sam.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        expect(res.status).toBe(200);
        expect(res.body.discount.code).toBe("WELCOME10");
    });

    it("refuses a code with characters that aren't allowed and leaves the cart without a discount", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10!" });
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_FAILED");
        expect((await maya.get("/api/v1/cart")).body.discount).toBeNull();
    });

    it("refuses an empty code", async () => {
        const maya = await loginAs("maya@example.com");
        const res = await maya.put("/api/v1/cart/discount").send({ code: "   " });
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_FAILED");
    });

    it("keeps a good code in the cart when a refused one is tried after it", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        const refused = await maya.put("/api/v1/cart/discount").send({ code: "OLD20" });
        expect(refused.status).toBe(400);
        const cart = await maya.get("/api/v1/cart");
        expect(cart.body.discount.code).toBe("WELCOME10");
    });

    it("removes the applied code and puts the total back to the full price", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        const res = await maya.delete("/api/v1/cart/discount");
        expect(res.status).toBe(200);
        expect(res.body.discount).toBeNull();
        // 4500 subtotal plus 500 shipping, nothing off
        expect(res.body.total).toBe(5000);
    });

    it("succeeds when there is no code to remove, even when called twice in a row", async () => {
        const maya = await loginAs("maya@example.com");
        const first = await maya.delete("/api/v1/cart/discount");
        const second = await maya.delete("/api/v1/cart/discount");
        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(second.body.discount).toBeNull();
    });

    it("removes the code only from the signed-in customer's cart, so Sam's code stays", async () => {
        const maya = await loginAs("maya@example.com");
        const sam = await loginAs("sam@example.com");
        await maya.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        await sam.put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        await maya.delete("/api/v1/cart/discount");
        expect((await sam.get("/api/v1/cart")).body.discount.code).toBe("WELCOME10");
    });

    it("turns away someone who isn't signed in on both routes", async () => {
        const put = await request(app).put("/api/v1/cart/discount").send({ code: "WELCOME10" });
        const del = await request(app).delete("/api/v1/cart/discount");
        for (const res of [put, del]) {
            expect(res.status).toBe(401);
            expect(res.body.error.code).toBe("NOT_SIGNED_IN");
        }
    });
});
