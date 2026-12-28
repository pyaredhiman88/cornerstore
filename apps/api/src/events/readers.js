import { prisma } from "../db.js";
import { orderEvent } from "./orderEvents.js";

// What every reader does with an event, wherever the event came from: Kafka (createConsumer.js) or, in a store without
// Kafka, straight from the outbox (withoutKafka.js).

// The event, checked, or null when this reader has no handler for its type. The type is looked at first: a new kind of event
// belongs to readers written for it, and is no fault to the ones that came before. Throws when the event itself is bad.
export function readEvent(text, handlers) {
    const raw = JSON.parse(text);
    if (typeof raw?.type === "string" && !Object.hasOwn(handlers, raw.type)) return null;
    return orderEvent.parse(raw);
}

// The record and the work in one transaction. P2002: the unique key said we've seen this event: roll back, do nothing
export async function once(consumer, event, handle) {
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
