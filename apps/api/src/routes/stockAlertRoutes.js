import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import * as alerts from "../services/stockAlertService.js";

export const stockAlertRouter = express.Router();

stockAlertRouter.use(requireUser);

function productId(req) {
    const id = idSchema.safeParse(req.params.productId);
    if (!id.success) throw new HttpError("Product id must be a number", 400, "INVALID_ID");
    return id.data;
}

stockAlertRouter.get("/:productId", async (req, res) => res.json(await alerts.hasAlert(req.user.id, productId(req))));
stockAlertRouter.put("/:productId", async (req, res) => res.json(await alerts.requestAlert(req.user.id, productId(req))));
stockAlertRouter.delete("/:productId", async (req, res) => res.json(await alerts.cancelAlert(req.user.id, productId(req))));
