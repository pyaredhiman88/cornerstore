import CircuitBreaker from "opossum";
import { search, PRODUCTS } from "./productIndex.js";
import { logger } from "../logger.js";

const SORT_FIELD = { name: "name.keyword", price: "priceCents", createdAt: "createdAt" };

// The question, as the search engine reads it. Kept apart from sending it, so a test can check it without a search engine
export function buildQuery({ q, category, onSale, minPrice, maxPrice, sort, page, limit }) {
    const filter = [];
    if (onSale) filter.push({ term: { onSale: true } });
    if (minPrice !== undefined || maxPrice !== undefined) filter.push({ range: { priceCents: { gte: minPrice, lte: maxPrice } } });
    return {
        from: (page - 1) * limit,
        size: limit,
        _source: false,
        track_total_hits: true,
        query: {
            bool: {
                must: {
                    multi_match: {
                        query: q,
                        // a match in the name counts three times as much as one in the description
                        fields: ["name^3", "description"],
                        // a slip or two, depending on the word's length: mugg finds mug
                        fuzziness: "AUTO",
                        // every word typed must be somewhere in the product, in any order
                        operator: "and"
                    }
                },
                filter
            }
        },
        // the chosen category narrows the results only after the counts are made: the other categories keep their counts,
        // so the customer can switch to one
        ...(category ? { post_filter: { term: { category } } } : {}),
        // best match first, unless the customer chose an order
        sort: sort ? [{ [SORT_FIELD[sort.field]]: sort.order }, "_score"] : ["_score", { createdAt: "desc" }],
        // the counts beside the results: how many in each category
        aggs: { categories: { terms: { field: "category", size: 20 } } }
    };
}

// Which products, in what order, and the counts. Nothing the customer reads: that comes from the database
async function ask(params) {
    const { body } = await search.search({ index: PRODUCTS, body: buildQuery(params) });
    return {
        ids: body.hits.hits.map(h => Number(h._id)),
        total: body.hits.total.value,
        facets: { categories: body.aggregations.categories.buckets.map(b => ({ slug: b.key, count: b.doc_count })) }
    };
}

// The search engine behind a circuit breaker (28.12). Half a second at most per search; when half the recent searches fail,
// the breaker opens and searches fail at once, without waiting, and the caller's fallback (the database search) answers.
// Ten seconds later one search is let through as a test: it works, the breaker closes; it fails, open again.
const breaker = new CircuitBreaker(ask, { timeout: 500, errorThresholdPercentage: 50, resetTimeout: 10_000 });
breaker.on("open", () => logger.warn("search breaker open: the database answers searches for now"));
breaker.on("halfOpen", () => logger.info("search breaker half open: one search goes through as a test"));
breaker.on("close", () => logger.info("search breaker closed: the search engine is back"));

export const searchProducts = params => breaker.fire(params);
