import { Client } from "@opensearch-project/opensearch";
import { config } from "../config.js";

// The search engine, when the store has one. Without it, search runs in PostgreSQL as before
export const search = config.OPENSEARCH_URL ? new Client({ node: config.OPENSEARCH_URL, requestTimeout: 2000 }) : null;

// The name the store searches. It's an alias: a pointer to the real index, so a rebuild can fill a new index beside the old
// one and move the pointer in one step (scripts/reindex.js)
export const PRODUCTS = "products";

// What a product looks like to the search engine, field by field.
// text: analysed (split into words, lower-cased, trimmed to the root: mugs -> mug), for searching inside.
// keyword: one exact value, for filters, sorting and counts.
export const productIndex = {
    settings: { number_of_shards: 1, number_of_replicas: 0 },
    mappings: {
        dynamic: "strict",
        properties: {
            // and an exact copy beside it, to sort by
            name: { type: "text", analyzer: "english", fields: { keyword: { type: "keyword" } } },
            description: { type: "text", analyzer: "english" },
            category: { type: "keyword" },
            priceCents: { type: "integer" },
            inStock: { type: "boolean" },
            onSale: { type: "boolean" },
            createdAt: { type: "date" }
        }
    }
};

// A product row as a search document: only what's searched, filtered or sorted on. Never what's shown: that comes from the database
export const toDocument = p => ({
    name: p.name,
    description: p.description ?? "",
    category: p.category?.slug ?? null,
    priceCents: p.priceCents,
    inStock: p.stock > 0,
    onSale: p.onSale,
    createdAt: p.createdAt
});
