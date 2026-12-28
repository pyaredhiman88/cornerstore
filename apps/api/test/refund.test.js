import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { stripe } from "../src/lib/stripe.js";
import { events } from "../src/lib/events.js";
import { retryRefunds, settleRefund } from "../src/services/refundService.js";
import { loginAs, resetDatabase } from "./helpers.js";

beforeEach(async () => {
    await resetDatabase();
    // Maya's order 2 (two mugs and a backpack, 69.00) was really paid
    await prisma.payment.create({
        data: { orderId: 2, providerId: "cs_paid", paymentIntentId: "pi_paid", amountCents: 6900, currency: "usd", status: "succeeded" }
    });
});
afterEach(() => vi.restoreAllMocks());

const timeout = () => Object.assign(new Error("Request timed out"), { type: "StripeConnectionError" });
const refusal = () => Object.assign(new Error("Charge already refunded"), { type: "StripeInvalidRequestError", statusCode: 400 });
const says = () => vi.spyOn(stripe.refunds, "create");
const body = (more = {}) => ({ amount: 1200, reason: "Broken mug", items: [{ productId: 5, quantity: 1 }], restock: true, key: randomUUID(), ...more });
const ask = async b => (await loginAs("admin@cornerstore.example")).post("/api/v1/admin/orders/2/refunds").send(b);
const row = () => prisma.refund.findFirst();
const news = (refund, status = "succeeded") => ({ id: "re_1", status, metadata: { refundId: String(refund.id) } });
const notices = () => prisma.email.count({ where: { kind: "refund" } });

describe("asking Stripe for a refund", () => {
    it("keeps the refund pending when Stripe doesn't answer, and asks again with the same key", async () => {
        const create = says().mockRejectedValueOnce(timeout()).mockResolvedValue({ id: "re_1" });
        const b = body();
        const res = await ask(b);
        expect(res.status).toBe(502);
        expect(res.body.error.code).toBe("REFUND_UNCONFIRMED");
        expect((await row()).status).toBe("pending");

        expect((await ask(b)).status).toBe(201);
        expect(await prisma.refund.count()).toBe(1);
        expect(create.mock.calls[0][1]).toEqual(create.mock.calls[1][1]);
        expect((await row()).stripeRefundId).toBe("re_1");
    });

    it("marks it failed when Stripe clearly refuses, and won't send that one again", async () => {
        const create = says().mockRejectedValue(refusal());
        const b = body();
        expect((await ask(b)).body.error.code).toBe("REFUND_FAILED");
        expect((await row()).status).toBe("failed");
        expect((await ask(b)).status).toBe(409);
        expect(create).toHaveBeenCalledTimes(1);
    });

    it("retries the unanswered ones by itself, but not a fresh one or one older than Stripe's memory", async () => {
        const create = says().mockRejectedValueOnce(timeout()).mockResolvedValue({ id: "re_1" });
        await ask(body());
        expect(await retryRefunds()).toEqual({ waiting: 0, sent: 0 });
        await prisma.refund.updateMany({ data: { createdAt: new Date(Date.now() - 24 * 3600 * 1000) } });
        expect(await retryRefunds()).toEqual({ waiting: 1, sent: 0 });
        expect(create).toHaveBeenCalledTimes(1);
        await prisma.refund.updateMany({ data: { createdAt: new Date(Date.now() - 5 * 60 * 1000) } });
        expect(await retryRefunds()).toEqual({ waiting: 1, sent: 1 });
        expect((await row()).stripeRefundId).toBe("re_1");
    });
});

describe("Stripe's word on a refund", () => {
    async function pending(more) {
        says().mockResolvedValue({ id: "re_1" });
        await ask(body(more));
        return row();
    }

    it("counts the money, the stock and the email once, however often it's repeated", async () => {
        const refund = await pending();
        await settleRefund(news(refund));
        await settleRefund(news(refund));
        expect((await prisma.order.findUnique({ where: { id: 2 } })).refundedCents).toBe(1200);
        expect((await prisma.product.findUnique({ where: { id: 5 } })).stock).toBe(31);
        expect(await notices()).toBe(1);
    });

    it("believes a success after we had marked the refund failed ourselves", async () => {
        const refund = await pending();
        await prisma.refund.update({ where: { id: refund.id }, data: { status: "failed", stripeRefundId: null } });
        await settleRefund(news(refund));
        expect((await row()).status).toBe("succeeded");
        expect((await prisma.order.findUnique({ where: { id: 2 } })).refundedCents).toBe(1200);
    });

    it("doesn't reopen a refund Stripe itself said had failed", async () => {
        const refund = await pending();
        await settleRefund(news(refund, "failed"));
        await settleRefund(news(refund));
        expect((await row()).status).toBe("failed");
        expect((await prisma.order.findUnique({ where: { id: 2 } })).refundedCents).toBe(0);
    });

    it("finishes the tax and the email on the next message, when a crash cut them short", async () => {
        const refund = await pending();
        await prisma.order.update({ where: { id: 2 }, data: { taxTransactionId: "tax_1" } });
        await prisma.refund.update({ where: { id: refund.id }, data: { status: "succeeded", taxCents: 100 } });
        const reversal = vi.spyOn(stripe.tax.transactions, "createReversal").mockResolvedValue({ id: "taxrev_1" });
        await settleRefund(news(refund));
        await settleRefund(news(refund));
        expect(reversal).toHaveBeenCalledTimes(1);
        expect(await notices()).toBe(1);
    });

    it("tells the product's watchers when the goods go back on the shelf", async () => {
        const refund = await pending();
        const heard = [];
        const listen = e => heard.push(e.productId);
        events.on("stock.changed", listen);
        await settleRefund(news(refund));
        events.off("stock.changed", listen);
        expect(heard).toContain(5);
    });
});

describe("cancelling a paid order", () => {
    const cancel = async () => (await loginAs("admin@cornerstore.example")).post("/api/v1/admin/orders/2/status").send({ status: "cancelled" });

    it("saves the refund with the cancel, so no answer from Stripe can't lose it", async () => {
        const create = says().mockRejectedValueOnce(timeout()).mockResolvedValue({ id: "re_1" });
        expect((await cancel()).status).toBe(502);
        expect((await prisma.order.findUnique({ where: { id: 2 } })).status).toBe("cancelled");
        expect(await row()).toMatchObject({ status: "pending", amountCents: 6900 });
        await prisma.refund.updateMany({ data: { createdAt: new Date(Date.now() - 5 * 60 * 1000) } });
        await retryRefunds();
        expect(create).toHaveBeenCalledTimes(2);
        expect((await row()).stripeRefundId).toBe("re_1");
    });

    it("gives back only what's left after an earlier refund", async () => {
        says().mockResolvedValueOnce({ id: "re_0" }).mockResolvedValue({ id: "re_1" });
        await ask(body());
        await cancel();
        expect((await prisma.refund.findMany({ orderBy: { id: "asc" } })).map(r => r.amountCents)).toEqual([1200, 5700]);
    });
});
