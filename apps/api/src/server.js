import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";
import { logger } from "./logger.js";
import { startMetrics } from "./metrics.js";
import { startSockets } from "./realtime/socket.js";
import { startNotifications } from "./services/notificationService.js";
import { startDeletions } from "./services/privacyService.js";
import { rollUpEvents } from "./services/eventService.js";
import { retryRefunds } from "./services/refundService.js";

const server = app.listen(config.PORT, () => {
    logger.info(`Server running on http://localhost:${config.PORT}`);
});
// the gauges, on a port of their own
startMetrics();
// the same server and port: requests that ask to upgrade go to the socket code
startSockets(server);
// and when an order ships, the customer's phones hear about it
startNotifications();
// and once an hour, the account deletions whose waiting period is over
startDeletions();
// and the events older than 90 days become daily totals
setInterval(() => rollUpEvents().catch(err => logger.error({ err }, "events roll-up")), 60 * 60 * 1000).unref();
// and refunds Stripe never answered about are asked again, with the same key
setInterval(() => retryRefunds().catch(err => logger.error({ err }, "refund retries")), 5 * 60 * 1000).unref();

// Docker asks politely first, with SIGTERM, and pulls the plug ten seconds later. Stop taking requests, finish the ones we
// have, hand the database its connections back, and leave.
process.on("SIGTERM", () => {
    logger.info("stopping: finishing the requests we have");
    server.close(async () => {
        await pool.end();
        logger.info("stopped");
        process.exit(0);
    });
    // live lines (an open order page, the admin's socket) never finish by themselves: their clients reconnect to another copy
    setTimeout(() => process.exit(0), 5000).unref();
});

process.on("unhandledRejection", err => {
    logger.fatal({ err }, "unhandled rejection, shutting down");
    process.exit(1);
});
