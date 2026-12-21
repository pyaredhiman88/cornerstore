import { Queue } from "bullmq";
import { connection } from "./connection.js";
import { logger } from "../logger.js";

// One Queue object per name, made the first time it's needed
const queues = new Map();
export function queue(name) {
    if (!queues.has(name)) {
        queues.set(name, new Queue(name, {
            connection,
            defaultJobOptions: {
                // finished jobs: a day, for debugging. Failed ones: two weeks, because a person has to look at them
                removeOnComplete: { age: 24 * 3600 },
                removeOnFail: { age: 14 * 24 * 3600 }
            }
        }));
    }
    return queues.get(name);
}

// Add a job. Without a jobs Redis, do the work now instead: the store behaves as it did before queues
export async function enqueue(name, jobName, data, opts = {}) {
    if (connection) return queue(name).add(jobName, data, opts);
    const { handlerFor } = await import("../jobs/index.js");
    try {
        await handlerFor(name, jobName)({ name: jobName, data, attemptsMade: 0 });
    } catch (err) {
        logger.error({ queue: name, job: jobName, data, message: err.message }, "job failed (no queue: not retried)");
    }
}

export async function closeQueues() {
    await Promise.all([...queues.values()].map(q => q.close()));
}
