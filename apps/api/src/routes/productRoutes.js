import express from "express";
import { list, getOne, getBySlug, getPage, streamStock } from "../controllers/productController.js";
import * as reviews from "../controllers/reviewController.js";
import { validate } from "../middleware/validate.js";
import { requireUser } from "../middleware/requireUser.js";
import { upload } from "../lib/upload.js";
import { uploadLimit } from "../middleware/rateLimits.js";
import { newReviewSchema, reviewListSchema, productPageSchema } from "../schemas/reviewSchemas.js";

export const productRouter = express.Router();

productRouter.get("/", list);
productRouter.get("/slug/:slug", getBySlug);
productRouter.get("/:id", getOne);
productRouter.get("/:id/stock/events", streamStock);
productRouter.get("/:id/page", validate(productPageSchema, "query"), getPage);
productRouter.get("/:id/reviews", validate(reviewListSchema, "query"), reviews.list);
// JSON, or multipart form data with an optional photo in a field called image
productRouter.post("/:id/reviews", requireUser, uploadLimit, upload.single("image"), validate(newReviewSchema), reviews.create);
