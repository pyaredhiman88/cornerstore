import { processStripeEvent } from "../services/webhookService.js";

export async function stripeEvent(job) {
    await processStripeEvent(job.data.eventId);
}
