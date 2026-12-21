import { config } from "../config.js";

// The rail: a Redis that saves to disk and never throws a key away. Both sides, the API and the worker, reach it the same way.
// No address: no queue at all, and each job runs straight away (queue.js).
const url = config.REDIS_JOBS_URL ? new URL(config.REDIS_JOBS_URL) : null;
export const connection = url ? { host: url.hostname, port: Number(url.port || 6379), password: url.password || undefined } : null;
