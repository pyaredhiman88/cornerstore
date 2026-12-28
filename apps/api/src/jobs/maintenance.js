import { cancelUnpaidOrders } from "../services/orderService.js";
import { rollUpEvents } from "../services/eventService.js";
import { runDeletions } from "../services/privacyService.js";
import { retryRefunds } from "../services/refundService.js";
import { requeueStuckEvents } from "../services/webhookService.js";

// The store's own chores. Each returns what it did: Bull Board shows it beside the job
export const cancelUnpaid = () => cancelUnpaidOrders();
export const rollUp = async () => { await rollUpEvents(); return "done"; };
export const deletions = async () => { await runDeletions(); return "done"; };
export const requeueStuck = () => requeueStuckEvents();
export const retryRefundsJob = () => retryRefunds();
