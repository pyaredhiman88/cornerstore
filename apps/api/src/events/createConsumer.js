import { kafka, TOPIC } from "./kafka.js";
import { orderEvent } from "./orderEvents.js";
import { logger } from "../logger.js";
import { prisma } from "../db.js";

// The careful parts, written once. groupId: this reader's name, and its place in the book.
// handlers: { "order.paid": async (event, tx) => ... }. A type this reader has no handler for is skipped: that's normal.
// idempotent: true for a reader whose work isn't safe to repeat. The handler then gets a transaction, and the event's id is
// recorded in it, with the work: both are saved, or neither. A repeat is refused by the unique key and changes nothing.
export async function createConsumer(groupId, handlers, { idempotent = false } = {}) {
    if (!kafka) {
        logger.fatal("KAFKA_BROKERS is not set: there is nothing to read");
        process.exit(1);
    }
    const consumer = kafka.consumer({ kafkaJS: { groupId, fromBeginning: true } });
    await consumer.connect();
    await consumer.subscribe({ topics: [TOPIC] });
    const log = logger.child({ consumer: groupId });

    await consumer.run({
        eachMessage: async ({ partition, message }) => {
            const event = orderEvent.parse(JSON.parse(message.value.toString()));
            const handle = handlers[event.type];
            if (!handle) return;
            if (idempotent) {
                const done = await once(groupId, event, handle);
                if (!done) return log.info({ type: event.type, orderId: event.data.orderId, event: event.id }, "skipped: already processed");
            } else {
                await handle(event);
            }
            log.info({ type: event.type, orderId: event.data.orderId, partition, offset: message.offset }, "handled");
        }
    });
    log.info("reading");

    // leave politely: Kafka hands our partitions to another reader at once, instead of waiting to notice we've gone
    for (const signal of ["SIGTERM", "SIGINT"]) {
        process.on(signal, async () => {
            log.info("stopping");
            await consumer.disconnect();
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
