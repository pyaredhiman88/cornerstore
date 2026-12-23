import { kafka, TOPIC } from "./kafka.js";
import { orderEvent } from "./orderEvents.js";
import { logger } from "../logger.js";

// The careful parts, written once. groupId: this reader's name, and its place in the book.
// handlers: { "order.paid": async (event) => ... }. A type this reader has no handler for is skipped: that's normal.
export async function createConsumer(groupId, handlers) {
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
            await handle(event);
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
