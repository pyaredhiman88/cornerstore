import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/db.js";
import { events } from "../src/lib/events.js";
import { addToOutbox } from "../src/events/outbox.js";
import { readEvent } from "../src/events/readers.js";
import { loadReaders, local, localRound } from "../src/events/withoutKafka.js";
import { resetDatabase } from "./helpers.js";

const data = { orderId: 2, userId: 1, totalCents: 6900, lines: [{ productId: 5, quantity: 2, unitPriceCents: 1200 }] };
const event = (more = {}) => ({ id: randomUUID(), type: "order.paid", version: 1, at: new Date().toISOString(), data, ...more });
const handlers = { "order.paid": () => {} };

describe("reading an event", () => {
    it("leaves a type it has no handler for alone, even one nobody had heard of when it was written", () => {
        expect(readEvent(JSON.stringify(event({ type: "stock.adjusted", data: { productId: 5 } })), handlers)).toBe(null);
        expect(readEvent(JSON.stringify(event({ type: "toString" })), handlers)).toBe(null);
    });
    it("reads its own types, and refuses a broken one", () => {
        expect(readEvent(JSON.stringify(event()), handlers).data.orderId).toBe(2);
        expect(() => readEvent(JSON.stringify(event({ data: {} })), handlers)).toThrow();
        expect(() => readEvent("not json", handlers)).toThrow(SyntaxError);
        expect(() => readEvent("null", handlers)).toThrow();
    });
});

describe("a store without Kafka", () => {
    beforeAll(loadReaders);
    beforeEach(resetDatabase);
    const add = type => prisma.$transaction(tx => addToOutbox(tx, type, data));
    const confirmations = () => prisma.email.count({ where: { kind: "order_confirmation", orderId: 2 } });

    it("sends a paid order's confirmation and counts the sale, once", async () => {
        await add("order.paid");
        expect(await localRound()).toBe(1);
        expect(await localRound()).toBe(0);
        // the same event again, as after a crash
        await prisma.outbox.updateMany({ data: { publishedAt: null } });
        await localRound();
        expect(await confirmations()).toBe(1);
        const [{ units }] = await prisma.$queryRaw`SELECT units FROM product_sales_daily WHERE product_id = 5`;
        expect(units).toBe(2);
    });

    it("tells the product's watchers when an order is cancelled", async () => {
        const heard = [], listen = e => heard.push(e.productId);
        events.on("stock.changed", listen);
        await add("order.cancelled");
        await localRound();
        events.off("stock.changed", listen);
        expect(heard).toEqual([5]);
    });

    it("keeps an event whose must-not-miss reader failed, and carries on past the others' failures", async () => {
        const fail = () => { throw new Error("away"); };
        local.readers.set("may-miss", { handlers: { "order.paid": fail }, onFailure: "dlq" });
        await add("order.paid");
        expect(await localRound()).toBe(1);
        local.readers.set("must-not-miss", { handlers: { "order.paid": fail }, onFailure: "stop" });
        await add("order.paid");
        await expect(localRound()).rejects.toThrow("away");
        expect(await prisma.outbox.count({ where: { publishedAt: null } })).toBe(1);
        local.readers.delete("may-miss");
        local.readers.delete("must-not-miss");
    });
});
