import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { reviewCart } from "../services/checkoutService.js";

export const checkoutRouter = express.Router();

checkoutRouter.get("/", requireUser, async (req, res) => {
    const addressId = Number(req.query.addressId) || null;
    res.json(await reviewCart(req.user.id, addressId));
});
