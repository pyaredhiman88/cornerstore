import { Worker } from "bullmq";
import { setTimeout } from "node:timers/promises";
import { connection } from "./connection.js";

const worker = new Worker("email", async job => {
    console.log("sending email for order", job.data.orderId);
    await setTimeout(1000);
    console.log("sent");
}, { connection });

worker.on("completed", job => console.log("job", job.id, "done"));
worker.on("failed", (job, err) => console.log("job", job.id, "failed:", err.message));
