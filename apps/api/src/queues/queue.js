import { Queue } from "bullmq";
import { connection } from "./connection.js";
import { logger } from "../logger.js";
import { telemetry } from "./telemetry.js";

// How hard each queue tries. The gap doubles each time (delay × 2, × 4 ...), and jitter makes each wait a little shorter at
// random, so jobs that failed together don't all come back together. The number comes from how long the work stays useful.
export const retries = {
    // 5 + 10 + 20 + ... + 320 seconds: about ten and a half minutes of trying. A confirmation is still worth sending then
    email: { attempts: 8, backoff: { type: "exponential", delay: 5000, jitter: 0.5 } },
    images: { attempts: 3, backoff: { type: "exponential", delay: 10000, jitter: 0.5 } },
    // money: keep trying for about eleven hours (10 s, 20 s ... the last wait almost six hours). The stored event is never lost meanwhile
    payments: { attempts: 13, backoff: { type: "exponential", delay: 10000, jitter: 0.5 } },
    // a search document a little late is fine; a few tries over about a minute, then a person looks (or the next rebuild fixes it)
    search: { attempts: 5, backoff: { type: "exponential", delay: 2000, jitter: 0.5 } },
    // a chore that fails isn't retried: its next run comes round anyway
    maintenance: { attempts: 1 }
};

// One Queue object per name, made the first time it's needed
const queues = new Map();
export function queue(name) {
    if (!queues.has(name)) {
        queues.set(name, new Queue(name, {
            connection,
            telemetry,
            defaultJobOptions: {
                ...retries[name],
                // finished jobs: a day, for debugging. Failed ones: two weeks, because a person has to look at them
                removeOnComplete: { age: 24 * 3600 },
                removeOnFail: { age: 14 * 24 * 3600 }
            }
        }));
        // Redis gone: it says so many times a second. One line every half minute is enough to notice
        let said = 0;
        queues.get(name).on("error", err => {
            if (Date.now() - said < 30_000) return;
            said = Date.now();
            logger.warn({ queue: name, message: err.message }, "can't reach the jobs Redis");
        });
    }
    return queues.get(name);
}

// Add a job. Without a jobs Redis, do the work now instead: the store behaves as it did before queues
// With Redis down, BullMQ waits for it to come back, for as long as it takes, and the request waiting on it would hang.
// Two seconds, then a clear error. (The add may still go through later; the job ids make that harmless.)
const ADD_LIMIT_MS = 2000;
export class QueueUnavailable extends Error {}

export async function enqueue(name, jobName, data, opts = {}) {
    if (connection) {
        let timer;
        const late = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new QueueUnavailable(`The ${name} queue didn't answer in ${ADD_LIMIT_MS / 1000} s`)), ADD_LIMIT_MS);
        });
        try {
            return await Promise.race([queue(name).add(jobName, data, opts), late]);
        } finally {
            clearTimeout(timer);
        }
    }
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
