// The API described in OpenAPI 3.1, for people, tools and AI.
// Served at /openapi.json; the reference page is /docs.
import { z } from "zod";
import { productList } from "../lib/listOptions.js";
import { newReviewSchema } from "../schemas/reviewSchemas.js";

// Shapes we already describe with Zod are generated from it,
// so the docs and the validation can't disagree
const fromZod = rule => {
    const { $schema, ...shape } = z.toJSONSchema(rule, { io: "output" });
    return shape;
};
const query = (name, schema) => ({ name, in: "query", schema });
const filters = Object.entries(productList.filters)
    .map(([name, rule]) => query(name, fromZod(rule)));
const sorts = productList.sorts.flatMap(field => [field, "-" + field]);

const ref = name => ({ $ref: `#/components/schemas/${name}` });
const json = (description, schema) =>
    ({ description, content: { "application/json": { schema } } });
const id = { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const slug = { name: "slug", in: "path", required: true, schema: { type: "string" } };

export const openapi = {
    openapi: "3.1.1",
    info: { title: "Cornerstore API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    paths: {
        "/products": {
            get: {
                summary: "List products, a page at a time",
                parameters: [
                    ...filters,
                    query("sort", { type: "string", enum: sorts }),
                    query("page", { type: "integer", minimum: 1, default: 1 }),
                    query("limit", { type: "integer", minimum: 1, maximum: 50, default: 12 })
                ],
                responses: {
                    200: json("A page of products", ref("ProductPage")),
                    400: json("An unknown filter, or a sort that isn't allowed", ref("Error"))
                }
            }
        },
        "/products/{id}": {
            get: {
                summary: "One product",
                parameters: [id],
                responses: {
                    200: json("The product", ref("Product")),
                    404: json("No such product", ref("Error"))
                }
            }
        },
        "/products/{id}/page": {
            get: {
                summary: "A product page: the product, its review totals and newest reviews",
                description: "Fetch later reviews from /products/{id}/reviews with nextCursor.",
                parameters: [
                    id, query("limit", { type: "integer", minimum: 1, maximum: 50, default: 20 })
                ],
                responses: {
                    200: json("The product and its first page of reviews", ref("ProductPageView")),
                    404: json("No such product", ref("Error"))
                }
            }
        },
        "/products/{id}/reviews": {
            get: {
                summary: "A product's reviews, newest first, by cursor",
                parameters: [
                    id, query("cursor", { type: "string" }),
                    query("limit", { type: "integer", minimum: 1, maximum: 50, default: 20 })
                ],
                responses: {
                    200: json("A page of reviews", ref("ReviewPage")),
                    404: json("No such product", ref("Error"))
                }
            },
            post: {
                summary: "Add a review",
                parameters: [id],
                requestBody: json("The review", ref("NewReview")),
                responses: {
                    201: json("The new review", ref("Review")),
                    409: json("This customer already reviewed this product", ref("Error")),
                    422: json("Values that break our rules", ref("Error"))
                }
            }
        },
        "/categories": {
            get: {
                summary: "Every category, with how many products it has",
                responses: { 200: json("The categories", { type: "array" }) }
            }
        },
        "/categories/{slug}/products": {
            get: {
                summary: "One category's products",
                parameters: [slug, query("page", { type: "integer", minimum: 1, default: 1 })],
                responses: {
                    200: json("The products", { type: "array" }),
                    404: json("No such category", ref("Error"))
                }
            }
        },
        "/orders": {
            get: {
                summary: "Every order, newest first",
                responses: { 200: json("The orders", { type: "array" }) }
            }
        },
        "/orders/export.csv": {
            get: {
                summary: "Every one of the signed-in customer's orders as a CSV download, one row per line",
                responses: {
                    200: { description: "order_id, placed_at, status, product, quantity, unit_price, line_total, order_total; money in dollars",
                        content: { "text/csv": { schema: { type: "string" } } } },
                    401: json("Not signed in", ref("Error")),
                    429: json("More than 10 exports in 15 minutes (TOO_MANY_EXPORTS)", ref("Error"))
                }
            }
        }
    },
    components: {
        schemas: {
            Product: {
                type: "object",
                properties: {
                    id: { type: "integer" }, name: { type: "string" },
                    price: { type: "integer", description: "cents" }, onSale: { type: "boolean" },
                    image: { type: "string" }, category: { type: ["string", "null"] },
                    description: { type: "string", description: "single product only" },
                    inStock: { type: "boolean", description: "single product only" }
                }
            },
            ProductPage: {
                type: "object",
                properties: {
                    applied: { type: "object" }, items: { type: "array", items: ref("Product") },
                    total: { type: "integer" }, page: { type: "integer" },
                    pages: { type: "integer" }
                }
            },
            Review: {
                type: "object",
                properties: {
                    id: { type: "integer" }, rating: { type: "integer" }, body: { type: "string" },
                    author: { type: "string" }, createdAt: { type: "string", format: "date-time" }
                }
            },
            ReviewPage: {
                type: "object",
                properties: {
                    items: { type: "array", items: ref("Review") },
                    nextCursor: { type: ["string", "null"] }
                }
            },
            ProductPageView: {
                type: "object",
                properties: {
                    product: ref("Product"),
                    reviews: {
                        type: "object",
                        properties: {
                            count: { type: "integer" },
                            averageRating: { type: ["number", "null"] },
                            items: { type: "array", items: ref("Review") },
                            nextCursor: { type: ["string", "null"] }
                        }
                    }
                }
            },
            NewReview: fromZod(newReviewSchema),
            Error: {
                type: "object",
                properties: {
                    error: {
                        type: "object",
                        required: ["code", "message"],
                        properties: {
                            code: { type: "string" }, message: { type: "string" },
                            fields: { type: "object" }
                        }
                    }
                }
            }
        }
    }
};
