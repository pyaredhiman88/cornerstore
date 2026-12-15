import { z } from "zod";

// Codes are matched without regard to case: trimmed, then stored and looked up in upper case
export const applyDiscountSchema = z.object({
    code: z.string({ error: "Code must be text" })
        .trim()
        .min(1, "Enter a code")
        .max(32, "At most 32 characters")
        .regex(/^[A-Za-z0-9_-]+$/, "Only letters, digits, - and _")
        .toUpperCase()
});
