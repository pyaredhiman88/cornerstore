import { randomUUID } from "node:crypto";
import { TOPIC } from "./kafka.js";
import { orderEvent } from "./orderEvents.js";

// Put an event in the outbox. tx: the transaction that makes the change, so the change and its event commit together.
// Checked against the promise here, before it's saved: a malformed event never even reaches the outbox.
export async function addToOutbox(tx, type, data) {
    const event = orderEvent.parse({ id: randomUUID(), type, version: 1, at: new Date().toISOString(), data });
    await tx.outbox.create({ data: { eventId: event.id, topic: TOPIC, key: String(data.orderId), payload: event } });
    return event;
}
