import { Queue } from "bullmq";
import { connection } from "./connection.js";

const emailQueue = new Queue("email", { connection });

const job = await emailQueue.add("order confirmation", { orderId: 12 });
console.log("added job", job.id);

await emailQueue.close();
