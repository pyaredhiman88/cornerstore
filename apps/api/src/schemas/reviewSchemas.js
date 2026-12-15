import { z } from "zod";

const stars = "Rating must be 1 to 5";

export const newReviewSchema = z.object({
    // a multipart form (a review with a photo) sends the rating as text
    rating: z.preprocess(v => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
        z.number({ error: "Rating must be a number" }).int(stars).min(1, stars).max(5, stars)),
    body: z.string({ error: "Write a few words" })
        .trim().min(1, "Write a few words").max(2000, "Keep it under 2000 characters")
});

export const reviewListSchema = z.object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).catch(20).default(20).transform(n => Math.min(n, 50))
});

// The product page shows the first page of reviews; later pages use reviewListSchema's cursor
export const productPageSchema = reviewListSchema.pick({ limit: true });
