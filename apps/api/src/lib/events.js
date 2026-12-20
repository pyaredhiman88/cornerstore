import { EventEmitter } from "node:events";
import { stateRedis } from "./redis.js";
import { logger } from "../logger.js";

// Two noticeboards. `events`: something happened here, and one copy of the API does the work (a push message goes once).
// `live`: something happened somewhere, and every copy tells the screens connected to it.
export const events = new EventEmitter();
export const live = new EventEmitter();
for (const board of [events, live]) board.setMaxListeners(0);   // one listener for every open order page: no warning at ten

const CHANNEL = "events";

export function publish(type, data) {
    const event = { type, ...data, at: new Date().toISOString() };
    events.emit(type, event);
    tellEveryCopy(event).catch(err => {
        logger.warn({ err: err.message, type }, "live update reached this copy only");
        receive({ id: lastId + 1, ...event });
    });
}

// Every event gets a number that only goes up, the same on every copy
async function tellEveryCopy(event) {
    if (!stateRedis) return receive({ id: lastId + 1, ...event });
    const id = await stateRedis.incr("events:last");
    await stateRedis.publish(CHANNEL, JSON.stringify({ id, ...event }));
}

// Listening takes a connection of its own: one that has subscribed can't send ordinary commands
if (stateRedis) {
    const listener = stateRedis.duplicate();
    listener.on("error", err => logger.warn({ err: err.message }, "live updates from other copies stopped"));
    listener.connect()
        .then(() => listener.subscribe(CHANNEL, text => receive(JSON.parse(text))))
        .catch(err => logger.warn({ err: err.message }, "not listening to other copies"));
}

// The last 200 are kept, so a client that was away can catch up
let lastId = 0;
const recent = [];

function receive(event) {
    lastId = event.id;
    recent.push(event);
    if (recent.length > 200) recent.shift();
    live.emit(event.type, event);
}

// The events after the last one a client saw, or null when we can't fill the gap (too old, or the server restarted)
export function eventsAfter(id) {
    if (id > lastId || (recent.length && id < recent[0].id - 1)) return null;
    return recent.filter(e => e.id > id);
}
