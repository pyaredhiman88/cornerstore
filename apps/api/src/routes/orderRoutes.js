import express from "express";
import { list, getOne, place, pay, cancel, streamEvents, exportCsv, invoice } from "../controllers/orderController.js";
import { requireUser } from "../middleware/requireUser.js";
import { validate } from "../middleware/validate.js";
import { exportLimit } from "../middleware/rateLimits.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import { reorder } from "../services/cartService.js";
import { placeOrderSchema, orderListSchema } from "../schemas/orderSchemas.js";

export const orderRouter = express.Router();

orderRouter.get("/", requireUser, validate(orderListSchema, "query"), list);
// before /:id, or Express reads "export.csv" as an order id
orderRouter.get("/export.csv", requireUser, exportLimit, exportCsv);
orderRouter.get("/:id", requireUser, getOne);
orderRouter.get("/:id/events", requireUser, streamEvents);
orderRouter.get("/:id/invoice", requireUser, invoice);
orderRouter.post("/", requireUser, validate(placeOrderSchema), place);
orderRouter.post("/:id/pay", requireUser, pay);
orderRouter.post("/:id/cancel", requireUser, cancel);

// the exercise's solution (15.29): the server does the work, so the web store gets the same button for free
orderRouter.post("/:id/reorder", requireUser, async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Order id must be a number", 400, "INVALID_ID");
    res.json(await reorder(req.user.id, id.data));
});
