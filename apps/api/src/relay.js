import client from "prom-client";
import { prisma } from "./db.js";
import { kafka } from "./events/kafka.js";
import { relayRound } from "./events/relayRound.js";
import { startMetrics } from "./metrics.js";
import { logger } from "./logger.js";
import { config } from "./config.js";

// The relay: the courier between the outbox and Kafka, a round twice a second (events/relayRound.js).
// Run exactly ONE copy: two would pick the same rows and send everything twice.
if (!kafka) {
    logger.fatal("KAFKA_BROKERS is not set: there is nowhere to deliver to");
    process.exit(1);
}
const producer = kafka.producer({ kafkaJS: { idempotent: true } });   // a retry is never written twice (27.7)
await producer.connect();

async function round() {
    const count = await relayRound(producer);
    if (count) logger.info({ count }, "published");
}

let stopping = false;
async function loop() {
    while (!stopping) {
        try {
            await round();
        } catch (err) {
            logger.warn({ err: err.message }, "can't publish just now: will retry");
        }
        await new Promise(r => setTimeout(r, 500));
    }
}

// the one number that says whether the relay is healthy: how long the oldest unsent event has waited
new client.Gauge({
    name: "outbox_oldest_unpublished_seconds", help: "How long the oldest event in the outbox has waited to be sent",
    async collect() {
        const [oldest] = await prisma.$queryRaw`SELECT EXTRACT(EPOCH FROM now() - min(created_at))::float AS age FROM outbox WHERE published_at IS NULL`;
        this.set(oldest.age ?? 0);
    }
});
startMetrics(config.WORKER_METRICS_PORT);
logger.info("relay running");
const running = loop();

for (const signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, async () => {
        stopping = true;
        await running;
        await producer.disconnect();
        process.exit(0);
    });
}
