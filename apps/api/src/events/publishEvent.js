import { randomUUID } from "node:crypto";
import { kafka, TOPIC } from "./kafka.js";
import { orderEvent } from "./orderEvents.js";
import { logger } from "../logger.js";

// One producer for the whole process: connected at start, disconnected at shut down
let producer = null;
export async function startPublisher() {
    if (!kafka) return;
    // idempotent: the broker drops a retry it has already written, so a lost acknowledgement never makes a copy (27.7)
    producer = kafka.producer({ kafkaJS: { idempotent: true } });
    await producer.connect();
}
export const stopPublisher = () => producer?.disconnect();

// Build the envelope, check it against the promise, and send it, keyed by the order: one order's events stay in order
export async function publishEvent(type, data) {
    const event = orderEvent.parse({ id: randomUUID(), type, version: 1, at: new Date().toISOString(), data });
    if (!producer) return logger.info({ type, orderId: data.orderId }, "no Kafka here: event not sent");
    await producer.send({ topic: TOPIC, messages: [{ key: String(data.orderId), value: JSON.stringify(event) }] });
    return event;
}
