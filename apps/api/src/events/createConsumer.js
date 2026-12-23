import client from "prom-client";
import { kafka, TOPIC } from "./kafka.js";
import { orderEvent } from "./orderEvents.js";
import { logger } from "../logger.js";
import { prisma } from "../db.js";
import { startMetrics } from "../metrics.js";
import { config } from "../config.js";

export const DLQ = `${TOPIC}.dlq`;
const deadLettered = new client.Counter({
    name: "events_dead_lettered_total", help: "Events a reader set aside on the dead letter topic", labelNames: ["consumer", "reason"]
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The careful parts, written once. groupId: this reader's name, and its place in the book.
// handlers: { "order.paid": async (event, tx) => ... }. A type this reader has no handler for is skipped: that's normal.
// idempotent: true for a reader whose work isn't safe to repeat. The handler then gets a transaction, and the event's id is
// recorded in it, with the work: both are saved, or neither. A repeat is refused by the unique key and changes nothing.
// onFailure: what to do with an event that still fails after its retries. "dlq": set it aside and carry on (each event
// stands alone). "stop": block the partition and let the alarm wake a person (order matters more than progress).
export async function createConsumer(groupId, handlers, { idempotent = false, onFailure = "dlq", retries = 3 } = {}) {
    if (!kafka) {
        logger.fatal("KAFKA_BROKERS is not set: there is nothing to read");
        process.exit(1);
    }
    const consumer = kafka.consumer({ kafkaJS: { groupId, fromBeginning: true } });
    const producer = kafka.producer({ kafkaJS: { idempotent: true } });   // for the dead letter topic: never a copy on a retry
    await Promise.all([consumer.connect(), producer.connect()]);
    await consumer.subscribe({ topics: [TOPIC] });
    const log = logger.child({ consumer: groupId });

    // Out of the doorway, not into the bin: the event as it came, why, who refused it and where it was
    async function setAside(message, partition, reason, error) {
        await producer.send({ topic: DLQ, messages: [{
            key: message.key, value: message.value,
            headers: { reason, error: String(error).slice(0, 500), consumer: groupId, partition: String(partition), offset: message.offset }
        }] });
        deadLettered.inc({ consumer: groupId, reason });
        log.error({ reason, error: String(error), partition, offset: message.offset }, "invalid event, sent to DLQ");
    }

    await consumer.run({
        eachMessage: async ({ partition, message }) => {
            // Kind one: the event itself is bad. It will never work, however often we try: set it aside at once
            let event;
            try {
                event = orderEvent.parse(JSON.parse(message.value.toString()));
            } catch (err) {
                return setAside(message, partition, err instanceof SyntaxError ? "not JSON" : "not a valid event", err.message);
            }
            const handle = handlers[event.type];
            if (!handle) return;
            // Kind two: the world is broken (the database is away). Try again, with a pause: blocking meanwhile is right
            for (let attempt = 1; ; attempt++) {
                try {
                    if (idempotent) {
                        const done = await once(groupId, event, handle);
                        if (!done) return log.info({ type: event.type, orderId: event.data.orderId, event: event.id }, "skipped: already processed");
                    } else {
                        await handle(event);
                    }
                    break;
                } catch (err) {
                    if (attempt <= retries) {
                        log.warn({ err: err.message, attempt, orderId: event.data.orderId }, "failed: trying again");
                        await sleep(500 * 2 ** attempt);
                        continue;
                    }
                    if (onFailure === "dlq") return setAside(message, partition, "kept failing", err.message);
                    throw err;   // "stop": the client reads this event again; the partition waits for a person
                }
            }
            log.info({ type: event.type, orderId: event.data.orderId, partition, offset: message.offset }, "handled");
        }
    });
    startMetrics(config.WORKER_METRICS_PORT);
    log.info("reading");

    // leave politely: Kafka hands our partitions to another reader at once, instead of waiting to notice we've gone
    for (const signal of ["SIGTERM", "SIGINT"]) {
        process.on(signal, async () => {
            log.info("stopping");
            await consumer.disconnect();
            await producer.disconnect();
            process.exit(0);
        });
    }
    return consumer;
}

// The record and the work in one transaction. P2002: the unique key said we've seen this event: roll back, do nothing
async function once(consumer, event, handle) {
    try {
        await prisma.$transaction(async tx => {
            await tx.processedEvent.create({ data: { consumer, eventId: event.id } });
            await handle(event, tx);
        });
        return true;
    } catch (err) {
        if (err.code === "P2002") return false;
        throw err;
    }
}
