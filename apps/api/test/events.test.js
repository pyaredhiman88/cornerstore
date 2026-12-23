import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A fake broker: the producer keeps what it was asked to send. These tests don't need Kafka.
const sent = vi.hoisted(() => []);
vi.mock("../src/events/kafka.js", () => ({
    TOPIC: "orders",
    kafka: { producer: () => ({ connect: async () => {}, disconnect: async () => {}, send: async m => { sent.push(m); } }) }
}));
vi.mock("../src/lib/tax.js", () => ({
    calculateTax: async ({ lines }) => ({
        calculationId: "taxcalc_test", shippingTax: 0, tax: 0,
        lines: lines.map(l => ({ productId: l.productId, taxCents: 0, rate: "0.0", region: "GB" }))
    })
}));

const { orderEvent } = await import("../src/events/orderEvents.js");
const { startPublisher } = await import("../src/events/publishEvent.js");
const { loginAs, resetDatabase } = await import("./helpers.js");

const BACKPACK = 3, MAYA_ADDRESS = 1;
beforeAll(startPublisher);
beforeEach(async () => { await resetDatabase(); sent.length = 0; });

describe("order events", () => {
    it("placing an order publishes one order.placed, keyed by the order", async () => {
        const maya = await loginAs("maya@example.com");
        await maya.put(`/api/v1/cart/items/${BACKPACK}`).send({ quantity: 1 });
        const placed = await maya.post("/api/v1/orders").send({ addressId: MAYA_ADDRESS, expectedTotal: 5000 });
        expect(placed.status).toBe(201);
        expect(sent).toHaveLength(1);
        const [message] = sent[0].messages;
        expect(message.key).toBe(String(placed.body.id));
        const event = JSON.parse(message.value);
        expect(event).toMatchObject({ type: "order.placed", version: 1, data: { orderId: placed.body.id, totalCents: 5000 } });
        expect(event.data.lines).toEqual([{ productId: BACKPACK, quantity: 1, unitPriceCents: expect.any(Number) }]);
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
