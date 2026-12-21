import { enqueue } from "./queue.js";

// The only place that knows the email queue's name and its job names: a typo here can't leave a job with nobody to do it
export const enqueueOrderConfirmation = orderId => enqueue("email", "order confirmation", { orderId });
export const enqueueRefundNotice = refundId => enqueue("email", "refund notice", { refundId });
export const enqueueResetLink = userId => enqueue("email", "reset link", { userId });
