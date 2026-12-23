import { z } from "zod";

// The order events: a public promise to readers we haven't met. Add optional fields freely; never remove, rename or change
// what a field means. A change like that is a new version, published beside the old until every reader has moved.
// docs/events.md says who reads each one.

const line = z.object({
    productId: z.number().int().positive(),
    quantity: z.number().int().positive(),
    unitPriceCents: z.number().int().nonnegative()   // the price at the moment of the order, not today's
});

// what happened, the ids involved, and the facts a reader needs. Nothing personal: no name, email or address
export const orderData = z.object({
    orderId: z.number().int().positive(),
    userId: z.number().int().positive(),
    lines: z.array(line).min(1),
    totalCents: z.number().int().nonnegative()
});

export const EVENT_TYPES = ["order.placed", "order.paid", "order.cancelled"];

// the envelope every event carries, whatever its type
export const orderEvent = z.object({
    id: z.uuid(),                       // this event's own id: how a reader recognises a repeat
    type: z.enum(EVENT_TYPES),
    version: z.literal(1),
    at: z.iso.datetime(),               // when it happened
    data: orderData
});
