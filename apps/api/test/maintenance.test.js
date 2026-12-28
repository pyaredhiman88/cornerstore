import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { resetDatabase } from "./helpers.js";

// Stripe's payment pages, faked: each test says which state Maya's page is in
const pages = new Map();
vi.mock("../src/lib/stripe.js", () => ({
    stripe: {
        checkout: {
            sessions: {
                retrieve: async id => ({ id, status: pages.get(id) }),
                expire: async id => { pages.set(id, "expired"); return { id, status: "expired" }; }
            }
        }
    }
}));
const { cancelUnpaidOrders } = await import("../src/services/orderService.js");

const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000);
beforeEach(async () => {
    await resetDatabase();
    pages.clear();
});

describe("cancelling unpaid orders", () => {
    it("cancels an order left unpaid, closes its payment page, and gives the stock back", async () => {
        await prisma.order.updateMany({ where: { id: { in: [1, 3] } }, data: { createdAt: hourAgo() } });
        pages.set("cs_test_maya_order_1", "open");
        const backpacks = (await prisma.product.findUnique({ where: { id: 3 } })).stock;
        expect(await cancelUnpaidOrders()).toEqual({ checked: 2, cancelled: 2, paying: 0 });
        expect(pages.get("cs_test_maya_order_1")).toBe("expired");
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("cancelled");
        expect((await prisma.product.findUnique({ where: { id: 3 } })).stock).toBe(backpacks + 1);
        // the history says the store did it, not the customer
        expect((await prisma.orderEvent.findFirst({ where: { orderId: 1, toStatus: "cancelled" } })).byUserId).toBeNull();
    });

    it("leaves an order alone if the customer finished paying on Stripe's page", async () => {
        await prisma.order.updateMany({ where: { id: 1 }, data: { createdAt: hourAgo() } });
        pages.set("cs_test_maya_order_1", "complete");
        expect(await cancelUnpaidOrders()).toEqual({ checked: 1, cancelled: 0, paying: 1 });
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
    });

    it("doesn't touch an order placed a minute ago, and running twice cancels nothing more", async () => {
        await prisma.order.updateMany({ where: { id: 3 }, data: { createdAt: hourAgo() } });
        expect((await cancelUnpaidOrders()).cancelled).toBe(1);
        expect(await cancelUnpaidOrders()).toEqual({ checked: 0, cancelled: 0, paying: 0 });
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("pending");
    });

    it("works through a long list a hundred at a time, oldest first", async () => {
        await prisma.order.updateMany({ where: { id: { in: [1, 3] } }, data: { createdAt: hourAgo() } });
        expect(await cancelUnpaidOrders({ batch: 1 })).toEqual({ checked: 1, cancelled: 1, paying: 0 });
        expect((await prisma.order.findUnique({ where: { id: 1 } })).status).toBe("cancelled");
        expect((await prisma.order.findUnique({ where: { id: 3 } })).status).toBe("pending");
    });
});
