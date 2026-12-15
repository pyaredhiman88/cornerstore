import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { loginAs, resetDatabase } from "./helpers.js";

beforeAll(resetDatabase);

describe("the audit log", () => {
    it("records a price change: who, what, before and after", async () => {
        const admin = await loginAs("admin@cornerstore.example");
        await admin.patch("/api/v1/admin/products/5").send({ price: 1300 });
        const row = await prisma.auditLog.findFirst({ where: { entity: "product", entityId: 5 } });
        expect(row).toMatchObject({ userId: 3, action: "product.updated", before: { priceCents: 1200 }, after: { priceCents: 1300 } });
    });

    it("refuses to change or remove a row", async () => {
        await expect(prisma.$executeRaw`DELETE FROM audit_log`).rejects.toThrow(/can only be added/);
    });
});
