import { createConsumer } from "../events/createConsumer.js";
import { enqueueOrderConfirmation } from "../queues/email.js";

// Order emails: a paid order gets its confirmation. This reader doesn't send it: it hands the job to the email queue, which
// has the retries, the backoff and the failed pile. A Kafka reader does quick, reliable things; slow, flaky ones go to a queue.
// Twice? Harmless: the job's id is made from the order's, and the email job checks sent_at before sending.
// Fails? It stops: a confirmation must never be skipped. The partition waits, and the lag alarm wakes a person.
// Replay? It ACTS on the world. Never reset this group to the beginning: only sent_at stands between a replay and an email
// to every customer the store has ever had.
await createConsumer("order-emails", {
    "order.paid": event => enqueueOrderConfirmation(event.data.orderId)
}, { onFailure: "stop" });
