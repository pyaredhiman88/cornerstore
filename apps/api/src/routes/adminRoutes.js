import express from "express";
import { prisma, prismaRead } from "../db.js";
import { validate, checkId } from "../middleware/validate.js";
import { refreshStorefront } from "../lib/storefront.js";
import {
    newProductSchema, productUpdateSchema, idSchema, categoryNameSchema, stockChangeSchema, lowStockSchema
} from "../schemas/productSchemas.js";
import { readList, adminProductList, adminOrderList } from "../lib/listOptions.js";
import { listAdminProducts, getAdminProduct, createProduct, updateProduct } from "../services/adminProductService.js";
import { listAdminCategories, createCategory, renameCategory, deleteCategory } from "../services/adminCategoryService.js";
import { upload } from "../lib/upload.js";
import { uploadLimit } from "../middleware/rateLimits.js";
import { saveProductImage } from "../services/imageService.js";
import { z } from "zod";
import { listAdminOrders, getAdminOrder, moveOrder } from "../services/adminOrderService.js";
import { adjustStock, countStock, listMovements } from "../services/stockService.js";
import { listLowStock } from "../services/lowStockService.js";
import { createRefund } from "../services/refundService.js";
import { taxReport } from "../services/taxReportService.js";
import { funnel, lookedNotBought } from "../services/eventService.js";
import * as customers from "../services/adminCustomerService.js";

// Every route in here is behind requireUser and requireRole("admin"), at the door in app.js
export const adminRouter = express.Router();
adminRouter.param("id", checkId);

// every product, as a file to download (before /products/:id, or ":id" would catch "export")
adminRouter.get("/products/export", async (req, res) => {
    res.attachment("products.json").json(await prisma.product.findMany());
});

adminRouter.get("/products", async (req, res) => {
    res.json(await listAdminProducts(readList(adminProductList, req.query)));
});

adminRouter.post("/products", validate(newProductSchema), async (req, res) => {
    res.status(201).json(await createProduct(req.valid));
});

adminRouter.get("/products/:id", async (req, res) => {
    res.json(await getAdminProduct(idSchema.parse(req.params.id)));
});


// The dashboard's four numbers. Four queries that don't depend on each other, so they run together.
adminRouter.get("/summary", async (req, res) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [ordersToday, revenue, toShip, lowStock] = await Promise.all([
        prismaRead.order.count({ where: { createdAt: { gte: today } } }),
        prismaRead.order.aggregate({
            _sum: { totalCents: true },
            where: { createdAt: { gte: today }, status: { in: ["paid", "shipped", "delivered"] } }
        }),
        prismaRead.order.count({ where: { status: "paid" } }),
        prismaRead.product.count({ where: { isActive: true, stock: { lt: 5 } } })
    ]);
    res.json({ ordersToday, revenueTodayCents: revenue._sum.totalCents ?? 0, toShip, lowStock });
});
// Best sellers of the last seven days, from the read model the sales-stats reader keeps: a small table, already added up,
// instead of joining every order and line. It's a moment behind the orders, and that's fine for a dashboard.
adminRouter.get("/sales/best", async (req, res) => {
    const rows = await prismaRead.$queryRaw`
        SELECT s.product_id AS id, p.name, SUM(s.units)::int AS units, SUM(s.revenue_cents)::int AS "revenueCents"
        FROM product_sales_daily s JOIN products p ON p.id = s.product_id
        WHERE s.day > current_date - 7
        GROUP BY s.product_id, p.name
        ORDER BY units DESC, s.product_id
        LIMIT 5`;
    res.json(rows);
});
// No DELETE: taking a product off sale is a PATCH of isActive, so old orders still make sense
adminRouter.patch("/products/:id", validate(productUpdateSchema), async (req, res) => {
    const product = await updateProduct(idSchema.parse(req.params.id), req.valid, req.user.id);
    await refreshStorefront(product.id);
    res.json(product);
});

adminRouter.get("/categories", async (req, res) => {
    res.json(await listAdminCategories());
});

adminRouter.post("/categories", validate(categoryNameSchema), async (req, res) => {
    res.status(201).json(await createCategory(req.valid.name));
});

adminRouter.patch("/categories/:id", validate(categoryNameSchema), async (req, res) => {
    await renameCategory(idSchema.parse(req.params.id), req.valid.name);
    res.status(204).end();
});

adminRouter.delete("/categories/:id", async (req, res) => {
    await deleteCategory(idSchema.parse(req.params.id));
    res.status(204).end();
});

// requireUser and requireRole have already run at the door: a customer is refused before a byte is read
adminRouter.post("/products/:id/image", uploadLimit, upload.single("image"), async (req, res) => {
    const alt = String(req.body.alt ?? "").trim().slice(0, 200);
    res.status(201).json(await saveProductImage(idSchema.parse(req.params.id), req.file, alt, req.user.id));
});

adminRouter.get("/orders", async (req, res) => {
    res.json(await listAdminOrders(readList(adminOrderList, req.query)));
});

adminRouter.get("/orders/:id", async (req, res) => {
    res.json(await getAdminOrder(idSchema.parse(req.params.id)));
});

const moveSchema = z.object({ status: z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]) });
adminRouter.post("/orders/:id/status", validate(moveSchema), async (req, res) => {
    res.json(await moveOrder(idSchema.parse(req.params.id), req.valid.status, req.user.id));
});

// Support: find a customer from whatever they gave us, one page per customer, notes, and a few safe, logged actions
adminRouter.get("/customers", validate(z.object({ q: z.string().trim().min(1).max(200) }), "query"), async (req, res) => {
    res.json(await customers.searchCustomers(req.valid.q));
});
adminRouter.get("/customers/:id", async (req, res) => {
    res.json(await customers.getCustomer(idSchema.parse(req.params.id)));
});
const noteSchema = z.object({ body: z.string().trim().min(2).max(2000) });
adminRouter.post("/customers/:id/notes", validate(noteSchema), async (req, res) => {
    res.status(201).json(await customers.addNote(idSchema.parse(req.params.id), req.valid.body, req.user.id));
});
const resendSchema = z.object({ orderId: z.number().int().positive() });
adminRouter.post("/customers/:id/resend-confirmation", validate(resendSchema), async (req, res) => {
    res.json(await customers.resendConfirmation(idSchema.parse(req.params.id), req.valid.orderId, req.user.id));
});
adminRouter.post("/customers/:id/password-reset", async (req, res) => {
    res.json(await customers.sendPasswordReset(idSchema.parse(req.params.id), req.user.id));
});

// How the shop is doing: the funnel for the last 7 days, and what people look at but don't buy
adminRouter.get("/insights", async (req, res) => {
    res.json({ funnel: await funnel(7), lookedNotBought: await lookedNotBought(30) });
});

// The tax report for a range of dates, as a spreadsheet: ?from=2026-12-01&to=2027-01-01
const rangeSchema = z.object({ from: z.coerce.date(), to: z.coerce.date() });
adminRouter.get("/reports/tax", validate(rangeSchema, "query"), async (req, res) => {
    res.attachment("tax-report.csv").type("text/csv").send(await taxReport(req.valid.from, req.valid.to));
});

// A refund: the amount in cents, a reason, the lines coming back (if any), and a key made when the form opened
const refundSchema = z.object({
    amount: z.number().int().positive(),
    reason: z.string().trim().min(3).max(200),
    items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() }))
        .max(50).default([]),
    restock: z.boolean().default(false),
    key: z.uuid()
});
adminRouter.post("/orders/:id/refunds", validate(refundSchema), async (req, res) => {
    const id = idSchema.parse(req.params.id);
    await createRefund(id, req.valid, req.user.id);
    res.status(201).json(await getAdminOrder(id));
});

adminRouter.post("/products/:id/stock", validate(stockChangeSchema), async (req, res) => {
    const id = idSchema.parse(req.params.id), { change, counted, reason, note } = req.valid;
    res.json(counted === undefined
        ? await adjustStock(id, { change, reason, note }, req.user.id)
        : await countStock(id, counted, note, req.user.id));
});

adminRouter.get("/products/:id/movements", async (req, res) => {
    res.json(await listMovements(idSchema.parse(req.params.id)));
});

adminRouter.get("/low-stock", validate(lowStockSchema, "query"), async (req, res) => {
    res.json(await listLowStock(req.valid));
});
