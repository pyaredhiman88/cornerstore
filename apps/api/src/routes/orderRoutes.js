import express from "express";
import { idempotent } from "../middleware/idempotency.js";
import { list, getOne, place, pay, cancel, streamEvents, exportCsv } from "../controllers/orderController.js";
import { requireUser } from "../middleware/requireUser.js";
import { saleDoor } from "../middleware/saleDoor.js";
import { validate } from "../middleware/validate.js";
import { exportLimit } from "../middleware/rateLimits.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import { reorder } from "../services/cartService.js";
import { placeOrderSchema, orderListSchema } from "../schemas/orderSchemas.js";
import { invoiceFile } from "../services/invoiceService.js";

export const orderRouter = express.Router();

orderRouter.get("/", requireUser, validate(orderListSchema, "query"), list);
// before /:id, or Express reads "export.csv" as an order id
orderRouter.get("/export.csv", requireUser, exportLimit, exportCsv);
orderRouter.get("/:id", requireUser, getOne);
orderRouter.get("/:id/events", requireUser, streamEvents);
// saleDoor before everything that costs: in a flash sale, the losers are turned away there
orderRouter.post("/", requireUser, saleDoor, validate(placeOrderSchema), idempotent, place);
orderRouter.post("/:id/pay", requireUser, pay);
orderRouter.post("/:id/cancel", requireUser, cancel);

// the invoice, or one of its credit notes (?number=2026-00002): the stored file, the same bytes every time, owner only
orderRouter.get("/:id/invoice", requireUser, async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    const number = /^\d{4}-\d{5}$/.test(req.query.number ?? "") ? req.query.number : null;
    const { name, body } = await invoiceFile(id.data, req.user, number);
    res.type("application/pdf").set("Content-Disposition", `inline; filename="${name}"`)
        .set("Cache-Control", "private, no-store").send(body);
});

// the exercise's solution (15.29): the server does the work, so the web store gets the same button for free
orderRouter.post("/:id/reorder", requireUser, async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    res.json(await reorder(req.user.id, id.data));
});
