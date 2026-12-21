// The queues' vital signs, on the worker's own metrics page. Every worker copy reports the same queue lengths
// (they all read one Redis), so the dashboard takes the max, never the sum.
import client from "prom-client";
import { queue } from "./queue.js";

export function measureQueues(names) {
    new client.Gauge({
        name: "jobs_waiting", help: "Jobs on the queue, not started yet", labelNames: ["queue"],
        async collect() {
            for (const name of names) {
                const c = await queue(name).getJobCounts("waiting", "prioritized");
                this.set({ queue: name }, c.waiting + c.prioritized);
            }
        }
    });
    new client.Gauge({
        name: "jobs_failed", help: "Jobs that ran out of tries, kept for a person to look at", labelNames: ["queue"],
        async collect() {
            for (const name of names) this.set({ queue: name }, await queue(name).getFailedCount());
        }
    });
    // the number customers feel: how long the oldest waiting job has waited. A long queue that moves fast is fine
    new client.Gauge({
        name: "jobs_oldest_waiting_seconds", help: "How long the oldest waiting job has waited", labelNames: ["queue"],
        async collect() {
            for (const name of names) {
                const [oldest] = await queue(name).getJobs(["waiting"], -1, -1);
                this.set({ queue: name }, oldest ? (Date.now() - oldest.timestamp) / 1000 : 0);
            }
        }
    });
    const took = new client.Histogram({
        name: "job_duration_seconds", help: "How long each job took to do", labelNames: ["queue", "result"],
        buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30]
    });
    return (name, job, result) => {
        if (job?.processedOn && job.finishedOn) took.observe({ queue: name, result }, (job.finishedOn - job.processedOn) / 1000);
    };
}
