import { enqueue } from "./queue.js";

// The only place that knows the email queue's name and its job names: a typo here can't leave a job with nobody to do it
// Each job's id says what it is: a second add with the same id is ignored while the first job is still kept.
// (A ":" isn't allowed in a BullMQ job id: dashes instead.) A support resend is a new, deliberate email: its own id.
export const enqueueOrderConfirmation = (orderId, { resend = false } = {}) => enqueue("email", "order confirmation",
    { orderId, resend }, { jobId: resend ? `order-confirmation-${orderId}-resend-${Date.now()}` : `order-confirmation-${orderId}` });
export const enqueueRefundNotice = refundId => enqueue("email", "refund notice", { refundId }, { jobId: `refund-notice-${refundId}` });
export const enqueueResetLink = userId => enqueue("email", "reset link", { userId });
