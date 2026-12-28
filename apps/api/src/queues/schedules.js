import { queue } from "./queue.js";

// The store's alarm clocks, kept in Redis: one clock for the whole store, however many API copies and workers run.
// upsert: starting a worker again, or ten workers, changes nothing; there's still one schedule of each.
export const SCHEDULES = [
    ["cancel unpaid orders", { every: 5 * 60 * 1000 }],
    ["roll up events", { pattern: "15 * * * *" }],      // a quarter past every hour
    ["run deletions", { pattern: "45 * * * *" }],
    // Stripe events stored but never finished
    ["requeue stuck events", { every: 5 * 60 * 1000 }],
    // refunds Stripe never answered about
    ["retry refunds", { every: 5 * 60 * 1000 }],
    // the outbox only needs a row until it's sent; a week later it can go
    ["clear sent outbox", { pattern: "30 3 * * *" }]
];

export async function startSchedules() {
    for (const [name, repeat] of SCHEDULES) {
        await queue("maintenance").upsertJobScheduler(name.replaceAll(" ", "-"), repeat, { name });
    }
}
