import { Worker } from "bullmq";
import { connection } from "./queues/connection.js";
import { handlerFor } from "./jobs/index.js";
import { startSchedules } from "./queues/schedules.js";
import { measureQueues } from "./queues/metrics.js";
import { startMetrics } from "./metrics.js";
import { pool } from "./db.js";
import { logger } from "./logger.js";
import { config } from "./config.js";
import { telemetry } from "./queues/telemetry.js";
import { startPublisher, stopPublisher } from "./events/publishEvent.js";

// The back room: the same code as the API, started with a different command. It takes jobs off the queues and does them.
if (!connection) {
    logger.fatal("REDIS_JOBS_URL is not set: there is no queue to take jobs from");
    process.exit(1);
}

// how many jobs of each queue one worker does at the same time
// email mostly waits on the network: several at once. Resizing keeps a processor busy: two at most
const settings = {
    // the email service takes at most so many a second (read your provider's limit). The limit is for the whole queue,
    // shared by every worker copy: more workers send no faster than this
    email: { concurrency: 5, limiter: { max: 10, duration: 1000 } },
    images: { concurrency: 2 },
    maintenance: { concurrency: 1 },
    payments: { concurrency: 5 },
    // small requests to the search engine: several at once
    search: { concurrency: 5 }
};
const measure = measureQueues(Object.keys(settings));

const workers = Object.entries(settings).map(([name, opts]) => {
    const worker = new Worker(name, job => handlerFor(name, job.name)(job), { connection, telemetry, ...opts });
    worker.on("completed", (job, result) => {
        measure(name, job, "done");
        logger.info({ queue: name, job: job.name, id: job.id, data: job.data, result }, "job done");
    });
    worker.on("failed", (job, err) => {
        measure(name, job, "failed");
        logger.warn({ queue: name, job: job?.name, id: job?.id, attempt: job?.attemptsMade, message: err.message }, "job failed");
    });
    return worker;
});
await startSchedules();
// its own metrics page, like every API copy: Prometheus visits each worker too
startMetrics(config.WORKER_METRICS_PORT);
// the payment job announces order.paid
await startPublisher();
logger.info({ queues: Object.keys(settings) }, "worker ready");

// A deploy asks us to stop: finish the jobs we're holding, take no new ones, then leave
process.on("SIGTERM", async () => {
    logger.info("stopping: finishing the jobs we hold");
    await Promise.all(workers.map(w => w.close()));
    await stopPublisher();
    await pool.end();
    logger.info("stopped");
    process.exit(0);
});
