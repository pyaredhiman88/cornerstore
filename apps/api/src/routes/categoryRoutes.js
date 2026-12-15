import express from "express";
import { list, products } from "../controllers/categoryController.js";
import { validate } from "../middleware/validate.js";
import { listQuerySchema } from "../schemas/productSchemas.js";

export const categoryRouter = express.Router();

categoryRouter.get("/", list);
categoryRouter.get("/:slug/products", validate(listQuerySchema, "query"), products);
