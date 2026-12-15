import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { validate } from "../middleware/validate.js";
import { quantitySchema, mergeSchema } from "../schemas/cartSchemas.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import * as cart from "../services/cartService.js";
import { applyDiscountSchema } from "../schemas/discountSchemas.js";
import * as discounts from "../services/discountService.js";

export const cartRouter = express.Router();

// No sign in needed: a guest's cart, priced by the server (19.1)
cartRouter.post("/quote", validate(mergeSchema), async (req, res) => res.json(await cart.quoteCart(req.valid.items)));

cartRouter.use(requireUser);

function productId(req) {
    const id = idSchema.safeParse(req.params.productId);
    if (!id.success) throw new HttpError("Product id must be a number", 400, "INVALID_ID");
    return id.data;
}

cartRouter.get("/", async (req, res) => res.json(await cart.getCart(req.user.id)));

cartRouter.put("/items/:productId", validate(quantitySchema), async (req, res) => {
    res.json(await cart.setQuantity(req.user.id, productId(req), req.valid.quantity));
});

cartRouter.delete("/items/:productId", async (req, res) => {
    res.json(await cart.removeItem(req.user.id, productId(req)));
});

cartRouter.delete("/", async (req, res) => res.json(await cart.clearCart(req.user.id)));

cartRouter.put("/discount", validate(applyDiscountSchema), async (req, res) => {
    res.json(await discounts.applyCode(req.user.id, req.valid.code));
});

cartRouter.delete("/discount", async (req, res) => res.json(await discounts.removeCode(req.user.id)));

cartRouter.post("/merge", validate(mergeSchema), async (req, res) => {
    res.json(await cart.mergeCart(req.user.id, req.valid.items));
});
