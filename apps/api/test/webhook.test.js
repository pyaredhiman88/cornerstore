import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import Stripe from "stripe";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";
import { requeueStuckEvents } from "../src/services/webhookService.js";
import { resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);

// The message Stripe sends when a customer has paid: here for Maya's pending order 1 (5000 cents)
function paidEvent(id = "evt_test_1") {
    return JSON.stringify({
        id, type: "checkout.session.completed",
        data: { object: { id: "cs_test_maya_order_1", metadata: { orderId: "1" }, payment_status: "paid", amount_total: 5000, currency: "usd" } }
    });
}

// Signed with our test secret, the way Stripe signs with the real one
function send(payload, secret = process.env.STRIPE_WEBHOOK_SECRET) {
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret });
    return request(app).post("/api/v1/webhooks/stripe")
        .set("Content-Type", "application/json").set("Stripe-Signature", signature).send(payload);
}

describe("the Stripe webhook", () => {
    it("marks the order paid", async () => {
        const res = await send(paidEvent());
        expect(res.status).toBe(200);
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("paid");
    });

    it("handles the same event twice only once", async () => {
        await send(paidEvent());
        await send(paidEvent());
        expect(await prisma.orderEvent.count({ where: { orderId: 1, toStatus: "paid" } })).toBe(1);
    });

    it("leaves the order pending when the amount doesn't match", async () => {
        const event = JSON.parse(paidEvent());
        event.data.object.amount_total = 100;
        const res = await send(JSON.stringify(event));
        expect(res.status).toBe(200);
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
    });
    it("refuses a bad signature", async () => {
        const res = await send(paidEvent(), "whsec_someone_else");
        expect(res.status).toBe(400);
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
    });
});

describe("a payment message whose work fails, in a store without a queue", () => {
    it("is kept, and finished by the clean-up that asks again", async () => {
        const broken = vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(new Error("the database is away"));
        expect((await send(paidEvent())).status).toBe(200);
        broken.mockRestore();
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
        await prisma.webhookEvent.updateMany({ data: { receivedAt: new Date(Date.now() - 10 * 60 * 1000) } });
        expect(await requeueStuckEvents()).toEqual({ requeued: 1 });
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("paid");
    });
});
