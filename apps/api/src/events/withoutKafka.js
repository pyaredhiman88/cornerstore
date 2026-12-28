import { relayRound } from "./relayRound.js";
import { once, readEvent } from "./readers.js";
import { logger } from "../logger.js";

// A small server has no room for Kafka. Its events still go through the outbox, and the same readers still do the work:
// here, inside the API, one event after another. Without this, nobody would send a paid order's confirmation.
export const local = { on: false, readers: new Map() };

// Stands where the relay's Kafka producer stands. A throw leaves the event in the outbox, for the next round
const toOurReaders = {
    async send({ messages }) {
        for (const { value } of messages)
            for (const [name, reader] of local.readers) await deliver(name, reader, value);
    }
};

async function deliver(name, { handlers, idempotent, onFailure }, value) {
    try {
        const event = readEvent(value, handlers);
        if (!event) return;
        const handle = handlers[event.type];
        await (idempotent ? once(name, event, handle) : handle(event));
    } catch (err) {
        // the same choice as with Kafka: a "stop" reader mustn't miss one, so the event waits and is tried again
        if (onFailure === "stop") throw err;
        logger.error({ consumer: name, error: err.message, value }, "event not handled: carrying on without it");
    }
}

export const localRound = () => relayRound(toOurReaders);

// Every reader the store has, in this process
export async function loadReaders() {
    local.on = true;
    await Promise.all(["catalogueSync", "salesStats", "orderEmails"].map(f => import(`../consumers/${f}.js`)));
}

export async function startLocalReaders() {
    await loadReaders();
    let busy = false;   // a slow round is never joined by a second one
    setInterval(async () => {
        if (busy) return;
        busy = true;
        await localRound().catch(err => logger.warn({ err: err.message }, "event not handled just now: will retry"));
        busy = false;
    }, 1000).unref();
    logger.info("no KAFKA_BROKERS: this process reads the outbox itself");
}
