import { Worker } from "bullmq";
import { connection } from "./queues/connection.js";
import { handlerFor } from "./jobs/index.js";
import { startSchedules } from "./queues/schedules.js";
import { pool } from "./db.js";
import { logger } from "./logger.js";

// The back room: the same code as the API, started with a different command. It takes jobs off the queues and does them.
if (!connection) {
    logger.fatal("REDIS_JOBS_URL is not set: there is no queue to take jobs from");
    process.exit(1);
}

// how many jobs of each queue one worker does at the same time
// email mostly waits on the network: several at once. Resizing keeps a processor busy: two at most
const settings = { email: { concurrency: 5 }, images: { concurrency: 2 }, maintenance: { concurrency: 1 } };

const workers = Object.entries(settings).map(([name, opts]) => {
    const worker = new Worker(name, job => handlerFor(name, job.name)(job), { connection, ...opts });
    worker.on("completed", (job, result) => logger.info({ queue: name, job: job.name, id: job.id, data: job.data, result }, "job done"));
    worker.on("failed", (job, err) => logger.warn({ queue: name, job: job?.name, id: job?.id, attempt: job?.attemptsMade, message: err.message }, "job failed"));
    return worker;
});
await startSchedules();
logger.info({ queues: Object.keys(settings) }, "worker ready");

// A deploy asks us to stop: finish the jobs we're holding, take no new ones, then leave
process.on("SIGTERM", async () => {
    logger.info("stopping: finishing the jobs we hold");
    await Promise.all(workers.map(w => w.close()));
    await pool.end();
    logger.info("stopped");
    process.exit(0);
});
