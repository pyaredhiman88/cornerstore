import { enqueue } from "./queue.js";

// one job per Stripe event: the event's own id makes a second add of the same event do nothing
export const enqueueStripeEvent = (eventId, { again = false } = {}) =>
    enqueue("payments", "stripe event", { eventId }, { jobId: again ? `stripe-${eventId}-again-${Date.now()}` : `stripe-${eventId}` });
