import { z } from "zod";

export const CATEGORIES = ["tech", "home", "travel"];

export const listQuerySchema = z.object({
    search: z.string().trim().max(80).optional(),
    category: z.enum(CATEGORIES).optional(),
    onSale: z.stringbool().catch(false).default(false),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).catch("asc").default("asc"),
    page: z.coerce.number().int().min(1).catch(1).default(1),
    limit: z.coerce.number().int().min(1).catch(12).default(12).transform(n => Math.min(n, 50))
});

export const idSchema = z.coerce.number({ error: "Product id must be a number" }).int("Product id must be a number").positive("Product id must be a number");

// One description of a valid product, for the admin form and the API. Prices are whole cents.
const productFields = {
    name: z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(80, "Name is too long"),
    description: z.string().trim().max(2000, "Description is too long"),
    price: z.number({ error: "Price must be a number" }).int("Price must be whole cents").positive("Price must be above zero")
        .max(10000000, "Price is too high"),
    category: z.string({ error: "Choose a category" }).trim().min(1, "Choose a category"),
    stock: z.number({ error: "Stock must be a number" }).int("Stock must be a whole number").min(0, "Stock can't be below zero"),
    onSale: z.boolean(),
    isActive: z.boolean()
};

// Creating: name, price and category are required. Editing: send only what changes.
export const newProductSchema = z.object(productFields).partial({ description: true, stock: true, onSale: true, isActive: true });
export const productUpdateSchema = z.object(productFields).omit({ stock: true }).partial();

export const categoryNameSchema = z.object({
    name: z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(60, "Name is too long")
});

export const stockChangeSchema = z.object({
    change: z.number({ error: "Change must be a whole number" }).int("Change must be a whole number")
        .refine(n => n !== 0, "Change can't be zero").optional(),
    counted: z.number().int("Count must be a whole number").min(0, "Count can't be below zero").optional(),
    reason: z.enum(["delivery", "damaged", "return", "stocktake", "correction"], { error: "Choose a reason" }),
    note: z.string().trim().max(200).optional()
}).refine(b => (b.change === undefined) !== (b.counted === undefined), "Send a change or a count");

// The threshold arrives as text from the address: a whole number, a default, and a ceiling
export const lowStockSchema = z.object({
    threshold: z.coerce.number().int().min(0).max(1000).catch(5).default(5),
    page: z.coerce.number().int().min(1).catch(1).default(1)
});
