import { prisma } from "../db.js";
import { cancelUnpaidOrders } from "../services/orderService.js";
import { rollUpEvents } from "../services/eventService.js";
import { runDeletions } from "../services/privacyService.js";
import { retryRefunds } from "../services/refundService.js";
import { requeueStuckEvents } from "../services/webhookService.js";

// The store's own chores. Each returns what it did: Bull Board shows it beside the job
export const cancelUnpaid = () => cancelUnpaidOrders();
export const rollUp = () => rollUpEvents();
export const deletions = async () => { await runDeletions(); return "done"; };
export const requeueStuck = () => requeueStuckEvents();
// events sent more than a week ago: Kafka has them, the outbox doesn't need them
export const clearOutbox = async () => {
    const { count } = await prisma.outbox.deleteMany({ where: { publishedAt: { lt: new Date(Date.now() - 7 * 24 * 3600 * 1000) } } });
    return `${count} removed`;
};
export const retryRefundsJob = () => retryRefunds();
