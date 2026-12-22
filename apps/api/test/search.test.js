import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

// Two levels. How the question is built needs no search engine. The real thing needs one: in the pipeline it's a service
// container, like PostgreSQL. Without OPENSEARCH_TEST_URL those tests are skipped. Set before the app loads its settings.
if (process.env.OPENSEARCH_TEST_URL) process.env.OPENSEARCH_URL = process.env.OPENSEARCH_TEST_URL;
const { buildQuery } = await import("../src/search/searchProducts.js");
const { search, PRODUCTS, productIndex } = await import("../src/search/productIndex.js");
const { indexProduct } = await import("../src/search/indexProduct.js");
const { app } = await import("../src/app.js");
const { prisma } = await import("../src/db.js");
const { resetDatabase } = await import("./helpers.js");

describe("the search question", () => {
    const base = { q: "blue mug", page: 2, limit: 24 };

    it("counts a match in the name three times, allows a slip, and wants every word", () => {
        const { multi_match } = buildQuery(base).query.bool.must;
        expect(multi_match).toMatchObject({ query: "blue mug", fields: ["name^3", "description"], fuzziness: "AUTO", operator: "and" });
    });

    it("turns the shop's filters into filters, which never change the score", () => {
        const { filter } = buildQuery({ ...base, onSale: true, maxPrice: 2000 }).query.bool;
        expect(filter).toEqual([{ term: { onSale: true } }, { range: { priceCents: { gte: undefined, lte: 2000 } } }]);
    });

    it("narrows to a category after counting, so every category keeps its count", () => {
        const query = buildQuery({ ...base, category: "drinkware" });
        expect(query.post_filter).toEqual({ term: { category: "drinkware" } });
        expect(query.query.bool.filter).toEqual([]);
    });

    it("asks for a page of ids only, and the counts per category", () => {
        const query = buildQuery(base);
        expect(query).toMatchObject({ from: 24, size: 24, _source: false });
        expect(query.aggs.categories.terms.field).toBe("category");
    });
});

describe.skipIf(!process.env.OPENSEARCH_TEST_URL)("search, with the real search engine", () => {
    beforeAll(async () => {
        await resetDatabase();
        const old = await search.indices.getAlias({ name: PRODUCTS }).then(r => Object.keys(r.body)).catch(() => []);
        for (const index of old) await search.indices.delete({ index });
        await search.indices.create({ index: "products-test", body: productIndex });
        await search.indices.putAlias({ index: "products-test", name: PRODUCTS });
        const category = await prisma.category.findFirst();
        for (const [name, description] of [
            ["Blue Coffee Mug", "A stoneware mug with a deep blue glaze."],
            ["Linen Tea Towel", "Printed with a row of coffee mugs."],
            ["Brass Desk Lamp", "A warm light for a desk."]
        ]) {
            const p = await prisma.product.create({ data: { name, description, slug: name.toLowerCase().replaceAll(" ", "-"), priceCents: 1500, stock: 5, categoryId: category.id } });
            await indexProduct(p.id);   // waits until the document can be found
        }
    });

    it("finds the mug through a typo, a plural and the wrong word order, the name match first", async () => {
        for (const q of ["mugg", "mugs", "coffee blue mug"]) {
            const res = await request(app).get("/api/v1/products").query({ q }).expect(200);
            expect(res.body.items[0].name, q).toBe("Blue Coffee Mug");
        }
        const res = await request(app).get("/api/v1/products").query({ q: "mug" }).expect(200);
        expect(res.body.items.map(i => i.name)).toEqual(["Blue Coffee Mug", "Linen Tea Towel"]);
        expect(res.body.facets.categories[0].count).toBe(2);
    });

    it("keeps counting every category when one is chosen", async () => {
        const res = await request(app).get("/api/v1/products").query({ q: "mug", category: "nothing-here" }).expect(200);
        expect(res.body.total).toBe(0);
        expect(res.body.facets.categories[0].count).toBe(2);
    });

    it("forgets a product that's taken off the shop", async () => {
        const lamp = await prisma.product.update({ where: { slug: "brass-desk-lamp" }, data: { isActive: false } });
        await indexProduct(lamp.id);
        const res = await request(app).get("/api/v1/products").query({ q: "brass lamp" }).expect(200);
        expect(res.body.total).toBe(0);
    });
});
