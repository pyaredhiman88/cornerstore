import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The doorman needs the shared Redis. The other test files run without one; this one gets its own database number
// of the test Redis. Without a test Redis, it's skipped
vi.hoisted(() => {
    const url = process.env.REDIS_STATE_URL ?? process.env.REDIS_CACHE_URL;
    if (url) process.env.REDIS_STATE_URL = new URL("/7", url).href;
});

const { prisma } = await import("../src/db.js");
const { stateRedis } = await import("../src/lib/redis.js");
// the readers, without Kafka: createConsumer only keeps each reader's handlers, so a test can hand them an event
const readers = vi.hoisted(() => ({}));
vi.mock("../src/events/createConsumer.js", () => ({ createConsumer: async (group, handlers) => { readers[group] = handlers; } }));
await import("../src/consumers/catalogueSync.js");
const { openSale, placesLeft } = await import("../src/lib/saleGate.js");
const { loginAs, resetDatabase } = await import("./helpers.js");

vi.mock("../src/lib/tax.js", () => ({
    calculateTax: async ({ lines }) => ({
        calculationId: "taxcalc_test", shippingTax: 0, tax: 0,
        lines: lines.map(l => ({ productId: l.productId, taxCents: 0, rate: "0.0", region: "GB" }))
    })
}));

const SNEAKERS = 6, MAYA_ADDRESS = 1, SAM_ADDRESS = 2;
const order = (who, addressId, expectedTotal = 7000) => who.post("/api/v1/orders").send({ addressId, expectedTotal });

beforeEach(async () => {
    await resetDatabase();
    await stateRedis.flushDb();
});
afterEach(() => vi.restoreAllMocks());

describe.skipIf(!stateRedis)("the sale gate", () => {
    it("lets in as many as there are places, and tells the next one sold out before the database", async () => {
        await openSale(SNEAKERS, 1);
        const maya = await loginAs("maya@example.com"), sam = await loginAs("sam@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        await sam.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        expect((await order(maya, MAYA_ADDRESS)).status).toBe(201);
        const transaction = vi.spyOn(prisma, "$transaction");
        const late = await order(sam, SAM_ADDRESS);
        expect(late.status).toBe(409);
        expect(late.body.error.code).toBe("SOLD_OUT");
        expect(transaction).not.toHaveBeenCalled();
        expect(await placesLeft(SNEAKERS)).toBe(0);
    });

    it("gives the place back when the order fails after the door", async () => {
        await openSale(SNEAKERS, 1);
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        expect((await order(maya, MAYA_ADDRESS, 100)).body.error.code).toBe("PRICE_CHANGED");
        await new Promise(done => setTimeout(done, 50));   // given back as the answer leaves
        expect(await placesLeft(SNEAKERS)).toBe(1);
    });

    it("gives the place back when an unpaid order is cancelled", async () => {
        await openSale(SNEAKERS, 1);
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        const placed = await order(maya, MAYA_ADDRESS);
        expect(await placesLeft(SNEAKERS)).toBe(0);
        expect((await maya.post(`/api/v1/orders/${placed.body.id}/cancel`)).status).toBe(200);
        // the request only announces order.cancelled: the catalogue reader gives the place back when it reads it (27.6)
        await readers["catalogue-sync"]["order.cancelled"]({ data: { orderId: placed.body.id, lines: [{ productId: SNEAKERS, quantity: 1 }] } });
        expect(await placesLeft(SNEAKERS)).toBe(1);
    });

    it("still sells no more than the stock when the counter is wrong: the database decides", async () => {
        await prisma.product.update({ where: { id: SNEAKERS }, data: { stock: 1 } });
        await openSale(SNEAKERS, 5);
        const maya = await loginAs("maya@example.com"), sam = await loginAs("sam@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        await sam.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        expect((await order(maya, MAYA_ADDRESS)).status).toBe(201);
        const second = await order(sam, SAM_ADDRESS);
        expect(second.body.error.code).toBe("OUT_OF_STOCK");
        expect((await prisma.product.findUnique({ where: { id: SNEAKERS } })).stock).toBe(0);
        expect(await placesLeft(SNEAKERS)).toBe(4);
    });

    it("lets everyone through to the database when Redis doesn't answer", async () => {
        await openSale(SNEAKERS, 0);
        vi.spyOn(stateRedis, "eval").mockRejectedValue(new Error("Connection timeout"));
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        expect((await order(maya, MAYA_ADDRESS)).status).toBe(201);
    });

    it("leaves products that aren't on sale alone", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${SNEAKERS}`).send({ quantity: 1 });
        expect((await order(maya, MAYA_ADDRESS)).status).toBe(201);
        expect(await placesLeft(SNEAKERS)).toBe(null);
    });
});
