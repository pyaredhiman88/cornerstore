import { createConsumer } from "../events/createConsumer.js";
import { enqueueOrderConfirmation } from "../queues/email.js";

// Order emails: a paid order gets its confirmation. This reader doesn't send it: it hands the job to the email queue, which
// has the retries, the backoff and the failed pile. A Kafka reader does quick, reliable things; slow, flaky ones go to a queue.
// Twice? Harmless: the job's id is made from the order's, and the email job checks sent_at before sending.
await createConsumer("order-emails", {
    "order.paid": event => enqueueOrderConfirmation(event.data.orderId)
});
