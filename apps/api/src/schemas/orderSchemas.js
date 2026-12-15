import { z } from "zod";

// Two things only. No products, no prices, no quantities: the server already has the cart.
export const placeOrderSchema = z.object({
    addressId: z.number().int().positive(),
    expectedTotal: z.number().int().nonnegative(),
    giftWrap: z.boolean().optional(),
    giftNote: z.string().optional(),
    giftWrapFee: z.number().int().optional()
});

export const orderListSchema = z.object({
    page: z.coerce.number().int().min(1).catch(1).default(1),
    limit: z.coerce.number().int().min(1).catch(10).default(10).transform(n => Math.min(n, 50))
});
