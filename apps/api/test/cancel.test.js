import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { stripe } from "../src/lib/stripe.js";
import { loginAs, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);
afterEach(() => vi.restoreAllMocks());

// Maya's pending order 1 has a payment page at Stripe (seed.sql). These tests say what state it's in.
const PAGE = "cs_test_maya_order_1";
function pageIs(status) {
    vi.spyOn(stripe.checkout.sessions, "retrieve").mockResolvedValue({ id: PAGE, status });
    return vi.spyOn(stripe.checkout.sessions, "expire").mockResolvedValue({ id: PAGE, status: "expired" });
}
const statusOf = async id => (await prisma.order.findUnique({ where: { id } })).status;

describe("cancelling an order whose payment page is open", () => {
    it("closes the page when the customer cancels", async () => {
        const expire = pageIs("open");
        const maya = await loginAs("maya@example.com");
        expect((await maya.post("/api/v1/orders/1/cancel")).status).toBe(200);
        expect(expire).toHaveBeenCalledWith(PAGE);
        expect(await statusOf(1)).toBe("cancelled");
    });

    it("closes the page when an admin cancels", async () => {
        const expire = pageIs("open");
        const admin = await loginAs("admin@cornerstore.example");
        expect((await admin.post("/api/v1/admin/orders/1/status").send({ status: "cancelled" })).status).toBe(200);
        expect(expire).toHaveBeenCalledWith(PAGE);
        expect(await statusOf(1)).toBe("cancelled");
    });

    it("refuses when the customer has just finished paying, and leaves the order for the webhook", async () => {
        pageIs("complete");
        const maya = await loginAs("maya@example.com");
        const res = await maya.post("/api/v1/orders/1/cancel");
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("NOT_CANCELLABLE");
        expect(await statusOf(1)).toBe("pending");
    });

    it("never touches the page of someone else's order", async () => {
        const expire = pageIs("open");
        const sam = await loginAs("sam@example.com");
        expect((await sam.post("/api/v1/orders/1/cancel")).status).toBe(404);
        expect(expire).not.toHaveBeenCalled();
    });
});
