import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import * as wishlist from "../services/wishlistService.js";

export const wishlistRouter = express.Router();

wishlistRouter.use(requireUser);

function productId(req) {
    const id = idSchema.safeParse(req.params.productId);
    if (!id.success) throw new HttpError("Product id must be a number", 400, "INVALID_ID");
    return id.data;
}

wishlistRouter.get("/", async (req, res) => res.json(await wishlist.getWishlist(req.user.id)));

wishlistRouter.put("/items/:productId", async (req, res) => {
    res.json(await wishlist.addItem(req.user.id, productId(req)));
});

wishlistRouter.delete("/items/:productId", async (req, res) => {
    res.json(await wishlist.removeItem(req.user.id, productId(req)));
});
