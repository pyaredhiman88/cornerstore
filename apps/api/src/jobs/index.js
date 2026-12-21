import * as email from "./email.js";

// Which function does which job: queue name, then job name
export const handlers = {
    email: {
        "order confirmation": email.orderConfirmation,
        "refund notice": email.refundNotice,
        "reset link": email.resetLink
    }
};

export function handlerFor(queueName, jobName) {
    const handler = handlers[queueName]?.[jobName];
    // a job nobody knows how to do is a bug: fail loudly
    if (!handler) throw new Error(`No handler for job "${jobName}" on queue "${queueName}"`);
    return handler;
}
