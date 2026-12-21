import { Queue } from "bullmq";
import { connection } from "./connection.js";
import { logger } from "../logger.js";

// How hard each queue tries. The gap doubles each time (delay × 2, × 4 ...), and jitter makes each wait a little shorter at
// random, so jobs that failed together don't all come back together. The number comes from how long the work stays useful.
export const retries = {
    // 5 + 10 + 20 + ... + 320 seconds: about ten and a half minutes of trying. A confirmation is still worth sending then
    email: { attempts: 8, backoff: { type: "exponential", delay: 5000, jitter: 0.5 } },
    images: { attempts: 3, backoff: { type: "exponential", delay: 10000, jitter: 0.5 } },
    // a chore that fails isn't retried: its next run comes round anyway
    maintenance: { attempts: 1 }
};

// One Queue object per name, made the first time it's needed
const queues = new Map();
export function queue(name) {
    if (!queues.has(name)) {
        queues.set(name, new Queue(name, {
            connection,
            defaultJobOptions: {
                ...retries[name],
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
