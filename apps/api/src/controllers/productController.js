import { listProducts, getProduct, getProductBySlug, getProductPage } from "../services/productService.js";
import { idSchema } from "../schemas/productSchemas.js";
import { readList, productList } from "../lib/listOptions.js";
import { HttpError } from "../lib/HttpError.js";
import { prisma } from "../db.js";
import { events } from "../lib/events.js";
import { stockLabel } from "../lib/stockLabel.js";

export async function list(req, res) {
    res.json(await listProducts(readList(productList, req.query)));
}

function productId(req) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) {
        throw new HttpError("Product id must be a number", 400, "INVALID_ID");
    }
    return id.data;
}

export async function getOne(req, res) {
    res.json(await getProduct(productId(req)));
}

export async function getBySlug(req, res) {
    res.json(await getProductBySlug(req.params.slug));
}

export async function getPage(req, res) {
    res.json(await getProductPage(productId(req), req.valid));
}

export function create(req, res) {
    res.status(201).json(req.valid);
}

// The live number can be a moment out of date, and that's fine: it's a courtesy. The checkout's guarded update is the one that has to be exact.
// Public (stock is public), so no sign in: instead, at most five open streams from one address.
const openFrom = new Map();
export async function streamStock(req, res) {
    const id = productId(req);
    const product = await prisma.product.findFirst({ where: { id, isActive: true }, select: { stock: true } });
    if (!product) throw new HttpError("Product not found", 404, "PRODUCT_NOT_FOUND");
    const open = openFrom.get(req.ip) ?? 0;
    if (open >= 5) throw new HttpError("Too many live connections from this address", 429, "TOO_MANY_STREAMS");
    openFrom.set(req.ip, open + 1);
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    res.flushHeaders();
    const send = label => res.write(`data: ${JSON.stringify({ productId: id, label })}\n\n`);
    send(stockLabel(product.stock));   // where it stands now, then every change
    const onChange = event => { if (event.productId === id) send(event.label); };
    events.on("stock.changed", onChange);
    const heartbeat = setInterval(() => res.write(": still here\n\n"), 20_000);
    req.on("close", () => {
        events.off("stock.changed", onChange);
        clearInterval(heartbeat);
        openFrom.set(req.ip, openFrom.get(req.ip) - 1);
    });
}
