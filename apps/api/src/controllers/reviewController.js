import { listReviews, addReview } from "../services/reviewService.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";

function productId(req) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Product id must be a number", 400, "INVALID_ID");
    return id.data;
}

export async function list(req, res) {
    res.json(await listReviews(productId(req), req.valid));
}

export async function create(req, res) {
    res.status(201).json(await addReview(productId(req), { ...req.valid, userId: req.user.id, file: req.file }));
}
