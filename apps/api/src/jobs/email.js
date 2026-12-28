import { UnrecoverableError } from "bullmq";
import { prisma } from "../db.js";
import { sendOrderConfirmation, sendRefundNotice } from "../services/emailService.js";
import { sendResetFor } from "../services/resetService.js";

// The email queue's jobs. Each one gets an id, and reads everything else fresh from the database when it runs.

export async function orderConfirmation(job) {
    const order = await prisma.order.findUnique({ where: { id: job.data.orderId } });
    // the job's own data is wrong: trying again can't help, so don't
    if (!order) throw new UnrecoverableError(`Order ${job.data.orderId} not found, when sending its confirmation`);
    // done already? A job can run twice (a retry, a worker that died before saying "done"): the second run does nothing.
    // Send, then write it down: if we crash in between, the customer may get two. None would be worse.
    const sent = await prisma.email.findFirst({ where: { orderId: order.id, kind: "order_confirmation", status: { in: ["sent", "not_configured"] } } });
    if (sent && !job.data.resend) return;
    await permanentIfRefused(() => sendOrderConfirmation(order.id));
}

export async function refundNotice(job) {
    const refund = await prisma.refund.findUnique({ where: { id: job.data.refundId } });
    if (!refund) throw new UnrecoverableError(`Refund ${job.data.refundId} not found, when sending its notice`);
    await permanentIfRefused(() => sendRefundNotice(refund));
}

export async function resetLink(job) {
    await permanentIfRefused(() => sendResetFor(job.data.userId));
}

// The mail server answered, and its answer was no: a 5xx code ("no such mailbox") stays no however often we ask.
// Anything else (a refused connection, a timeout, a 4xx "try later") is the world outside, and worth another try.
async function permanentIfRefused(send) {
    try {
        await send();
    } catch (err) {
        if (err.responseCode >= 500) throw new UnrecoverableError(`The mail server refused it: ${err.response}`);
        throw err;
    }
}
