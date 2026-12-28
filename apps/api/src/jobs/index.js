import * as email from "./email.js";
import * as images from "./images.js";
import * as maintenance from "./maintenance.js";
import * as payments from "./payments.js";
import * as search from "./search.js";

// Which function does which job: queue name, then job name
export const handlers = {
    email: {
        "order confirmation": email.orderConfirmation,
        "refund notice": email.refundNotice,
        "reset link": email.resetLink
    },
    images: {
        resize: images.resize
    },
    maintenance: {
        "cancel unpaid orders": maintenance.cancelUnpaid,
        "roll up events": maintenance.rollUp,
        "run deletions": maintenance.deletions,
        "requeue stuck events": maintenance.requeueStuck,
        "clear sent outbox": maintenance.clearOutbox,
        "retry refunds": maintenance.retryRefundsJob
    },
    payments: {
        "stripe event": payments.stripeEvent
    },
    search: {
        "index product": search.indexOne
    }
};

export function handlerFor(queueName, jobName) {
    const handler = handlers[queueName]?.[jobName];
    // a job nobody knows how to do is a bug: fail loudly
    if (!handler) throw new Error(`No handler for job "${jobName}" on queue "${queueName}"`);
    return handler;
}
