import { z } from "zod";

const quantity = z.number({ error: "Quantity must be a number" }).int().min(1, "At least 1").max(20, "At most 20 of one product");

// No price, no name, no total: the server works those out
export const quantitySchema = z.object({ quantity });
export const mergeSchema = z.object({
    items: z.array(z.object({ productId: z.number().int().positive(), quantity })).max(50)
});
