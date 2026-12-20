import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "../src/db.js";
import { loginAs, resetDatabase } from "./helpers.js";

let queries = 0;
prisma.$on("query", () => queries++);

describe("queries per request", () => {
    beforeEach(resetDatabase);

    // a loop with a query inside it passes every other test: this one counts
    it("merges a cart of many items with the same number of queries as a cart of one", async () => {
        const maya = await loginAs("maya@example.com");
        const ids = (await prisma.product.findMany({ where: { isActive: true, stock: { gt: 0 } }, take: 5 })).map(p => p.id);
        const merge = async count => {
            queries = 0;
            const items = ids.slice(0, count).map(productId => ({ productId, quantity: 1 }));
            const res = await maya.post("/api/v1/cart/merge").send({ items });
            expect(res.status).toBe(200);
            return queries;
        };
        const forOne = await merge(1);
        expect(await merge(5)).toBe(forOne);
    });
});
