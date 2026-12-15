import { z } from "zod";
import { HttpError } from "./HttpError.js";

// Each list says what may be filtered and sorted. Anything else is refused.
export const productList = {
    filters: {
        category: z.string().trim().max(60),
        onSale: z.stringbool(),
        minPrice: z.coerce.number().int().min(0),
        maxPrice: z.coerce.number().int().min(0),
        q: z.string().trim().max(80)
    },
    sorts: ["name", "price", "createdAt"]
};

const PAGING = ["page", "limit", "sort"];

export function readList(list, query) {
    const filters = {};
    for (const [name, value] of Object.entries(query)) {
        if (PAGING.includes(name)) continue;
        const rule = list.filters[name];
        if (!rule) {
            const allowed = Object.keys(list.filters).join(", ");
            const message = `Unknown filter ${name}. Allowed: ${allowed}`;
            throw new HttpError(message, 400, "UNKNOWN_FILTER");
        }
        const parsed = rule.safeParse(value);
        if (!parsed.success) throw new HttpError(`${name} is not valid`, 400, "INVALID_FILTER");
        if (parsed.data !== "") filters[name] = parsed.data;
    }

    let sort = null;
    if (query.sort) {
        const field = query.sort.replace(/^-/, "");
        if (!list.sorts.includes(field)) {
            const message = `Can't sort by ${field}. Allowed: ${list.sorts.join(", ")}`;
            throw new HttpError(message, 400, "INVALID_SORT");
        }
        sort = { field, order: query.sort.startsWith("-") ? "desc" : "asc" };
    }

    const limit = Math.min(Math.max(Math.trunc(Number(query.limit)) || 12, 1), 50);
    const page = Math.max(Math.trunc(Number(query.page)) || 1, 1);
    return { filters, sort, page, limit, applied: { filters, sort: query.sort ?? null, limit } };
}

// Staff see inactive products too, and can filter by status and low stock
export const adminProductList = {
    filters: {
        q: z.string().trim().max(80),
        status: z.enum(["active", "inactive"]),
        stock: z.enum(["low"]),
        category: z.string().trim().max(60)
    },
    sorts: ["name", "price", "stock", "createdAt"]
};

export const adminOrderList = {
    filters: {
        status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]),
        q: z.string().trim().max(80)
    },
    sorts: ["createdAt", "total"]
};
