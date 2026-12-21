import { prisma } from "../db.js";
import { sendOrderConfirmation, sendRefundNotice } from "../services/emailService.js";
import { sendResetFor } from "../services/resetService.js";

// The email queue's jobs. Each one gets an id, and reads everything else fresh from the database when it runs.

export async function orderConfirmation(job) {
    const order = await prisma.order.findUnique({ where: { id: job.data.orderId } });
    if (!order) throw new Error(`Order ${job.data.orderId} not found, when sending its confirmation`);
    await sendOrderConfirmation(order.id);
}

export async function refundNotice(job) {
    const refund = await prisma.refund.findUnique({ where: { id: job.data.refundId } });
    if (!refund) throw new Error(`Refund ${job.data.refundId} not found, when sending its notice`);
    await sendRefundNotice(refund);
}

export async function resetLink(job) {
    await sendResetFor(job.data.userId);
}
