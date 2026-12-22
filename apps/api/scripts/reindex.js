// Rebuild the search index from PostgreSQL, the truth: npm run search:reindex
// To fill it the first time, to recover if it's lost or a job was missed, and when the index definition changes (a field's
// analysis can't change on an index that holds data). A new index is filled beside the old one, then the "products" name
// moves to it in one step: searches never see a half-filled index.
import { prisma } from "../src/db.js";
import { search, PRODUCTS, productIndex, toDocument } from "../src/search/productIndex.js";

const BATCH = 500;

if (!search) {
    console.error("OPENSEARCH_URL isn't set: there's no search engine to fill");
    process.exit(1);
}

const started = Date.now();
const name = `${PRODUCTS}-${new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14)}`;
await search.indices.create({ index: name, body: productIndex });

let lastId = 0;
let count = 0;
for (;;) {
    const batch = await prisma.product.findMany({
        where: { isActive: true, id: { gt: lastId } }, orderBy: { id: "asc" }, take: BATCH, include: { category: true }
    });
    if (batch.length === 0) break;
    // one request for the whole batch: an action line, then the document, for each product
    const body = batch.flatMap(p => [{ index: { _index: name, _id: String(p.id) } }, toDocument(p)]);
    const { body: result } = await search.bulk({ body });
    if (result.errors) {
        const first = result.items.find(i => i.index?.error);
        throw new Error(`Some products weren't indexed: ${JSON.stringify(first.index.error)}`);
    }
    count += batch.length;
    lastId = batch.at(-1).id;
}
// make everything just sent searchable before the switch
await search.indices.refresh({ index: name });

// move the name: away from the old index, onto the new one, in one step
const { body: old } = await search.indices.getAlias({ name: PRODUCTS }).catch(() => ({ body: {} }));
await search.indices.updateAliases({
    body: { actions: [...Object.keys(old).map(index => ({ remove: { index, alias: PRODUCTS } })), { add: { index: name, alias: PRODUCTS } }] }
});
for (const index of Object.keys(old)) await search.indices.delete({ index });

console.log(`${count} products in ${name}, ${((Date.now() - started) / 1000).toFixed(1)} s. "${PRODUCTS}" points at it now.`);
await prisma.$disconnect();
