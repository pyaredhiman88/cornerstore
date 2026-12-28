import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";
import { logger } from "./logger.js";
import { startMetrics } from "./metrics.js";
import { startSockets } from "./realtime/socket.js";
import { startNotifications } from "./services/notificationService.js";
import { startDeletions } from "./services/privacyService.js";
import { rollUpEvents } from "./services/eventService.js";
import { connection } from "./queues/connection.js";
import { retryRefunds } from "./services/refundService.js";
import { requeueStuckEvents } from "./services/webhookService.js";
import { clearOutbox } from "./jobs/maintenance.js";
import { kafka } from "./events/kafka.js";
import { startLocalReaders } from "./events/withoutKafka.js";

const server = app.listen(config.PORT, () => {
    logger.info(`Server running on http://localhost:${config.PORT}`);
});
// the gauges, on a port of their own
startMetrics();
// the same server and port: requests that ask to upgrade go to the socket code
startSockets(server);
// and when an order ships, the customer's phones hear about it
startNotifications();
// The regular chores are scheduled jobs now (src/queues/schedules.js), run once for the whole store by a worker.
// Only a store with no queue (a laptop without Redis, or a small server) keeps them here, in this one copy
if (!connection) {
    const every = (minutes, name, chore) =>
        setInterval(() => chore().catch(err => logger.error({ err }, name)), minutes * 60 * 1000).unref();
    startDeletions();
    every(60, "events roll-up", rollUpEvents);
    // refunds Stripe never answered about are asked again, with the same key
    every(5, "refund retries", retryRefunds);
    // Stripe events we stored and answered, whose work then failed: nobody else would try them again
    every(5, "stuck events", requeueStuckEvents);
    every(24 * 60, "clear sent outbox", clearOutbox);
}
// no Kafka: the readers of our order events (emails, stock labels, sales totals) work here too
if (!kafka) await startLocalReaders();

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
