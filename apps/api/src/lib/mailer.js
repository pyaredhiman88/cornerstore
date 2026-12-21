import nodemailer from "nodemailer";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { logger } from "../logger.js";

// We don't deliver mail ourselves: we hand it to an email service over SMTP. On our laptops that's Mailpit, an inbox
// that keeps everything and sends nothing on. Without SMTP_URL, nothing is sent, and the emails table says so.
const transport = config.SMTP_URL ? nodemailer.createTransport(config.SMTP_URL) : null;

// One email, written down whatever happens. It runs in the worker now, so a failed send throws: the queue tries again later.
export async function sendEmail({ to, subject, text, kind, userId = null, orderId = null }) {
    let status = "not_configured",
        messageId = null;
    if (transport) {
        try {
            const info = await transport.sendMail({
                from: config.MAIL_FROM,
                replyTo: config.MAIL_REPLY_TO,
                to,
                subject,
                text
            });
            status = "sent";
            messageId = info.messageId;
        } catch (err) {
            logger.warn({ kind, orderId, message: err.message }, "email not sent");
            await prisma.email.create({ data: { userId, orderId, to, kind, subject, status: "failed" } });
            throw err;
        }
    }
    await prisma.email.create({ data: { userId, orderId, to, kind, subject, status, messageId } });
    return status;
}
