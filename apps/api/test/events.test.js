import { beforeEach, describe, expect, it, vi } from "vitest";

// The outbox's last step can be made to fail, to prove the order and its event go together
const fail = vi.hoisted(() => ({ next: false }));
vi.mock("../src/events/outbox.js", async original => {
    const real = await original();
    return { addToOutbox: (...args) => { if (fail.next) throw new Error("crash at the last step"); return real.addToOutbox(...args); } };
});
vi.mock("../src/lib/tax.js", () => ({
    calculateTax: async ({ lines }) => ({
        calculationId: "taxcalc_test", shippingTax: 0, tax: 0,
        lines: lines.map(l => ({ productId: l.productId, taxCents: 0, rate: "0.0", region: "GB" }))
    })
}));

const { prisma } = await import("../src/db.js");
const { orderEvent } = await import("../src/events/orderEvents.js");
const { relayRound } = await import("../src/events/relayRound.js");
const { loginAs, resetDatabase } = await import("./helpers.js");

const BACKPACK = 3, MAYA_ADDRESS = 1;
beforeEach(async () => { await resetDatabase(); fail.next = false; });

async function placeOne() {
    const maya = await loginAs("maya@example.com");
    await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
    return maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000 });
}

describe("order events, through the outbox", () => {
    it("placing an order writes exactly one order.placed to the outbox, keyed by the order", async () => {
        const placed = await placeOne();
        expect(placed.status).toBe(201);
        const rows = await prisma.outbox.findMany();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ topic: "orders", key: String(placed.body.id), publishedAt: null });
        expect(orderEvent.parse(rows[0].payload)).toMatchObject({ type: "order.placed", data: { orderId: placed.body.id, totalCents: 5000 } });
    });

    it("if the transaction fails at its last step, there's no order and no event", async () => {
        const before = await prisma.order.count();
        fail.next = true;
        const placed = await placeOne();
        expect(placed.status).toBe(500);
        expect(await prisma.outbox.count()).toBe(0);
        expect(await prisma.order.count()).toBe(before);
    });

    it("the relay sends every waiting row, in order, and marks each one", async () => {
        for (let i = 0; i < 3; i++) await placeOne();
        const sent = [];
        expect(await relayRound({ send: async m => { sent.push(m); } })).toBe(3);
        expect(sent.map(m => m.messages[0].key)).toEqual((await prisma.outbox.findMany({ orderBy: { id: "asc" } })).map(r => r.key));
        expect(await prisma.outbox.count({ where: { publishedAt: null } })).toBe(0);
    });

    it("a valid event passes the schema, and one with a field missing doesn't", () => {
        const event = {
            id: "0b8f7a52-1c2d-4e5f-8a9b-0c1d2e3f4a5b", type: "order.placed", version: 1, at: new Date().toISOString(),
            data: { orderId: 41, userId: 7, totalCents: 2400, lines: [{ productId: 3, quantity: 1, unitPriceCents: 2400 }] }
        };
        expect(orderEvent.safeParse(event).success).toBe(true);
        const { totalCents, ...noTotal } = event.data;
        expect(orderEvent.safeParse({ ...event, data: noTotal }).success).toBe(false);
    });
});
