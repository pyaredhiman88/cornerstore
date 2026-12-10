import { EventEmitter } from "node:events";

// The store's noticeboard: one part of the server announces a fact, and the parts that asked to be told hear it
export const events = new EventEmitter();
events.setMaxListeners(0);   // one listener for every open order page: no warning at ten

// Every event gets a number that only goes up, and the last 200 are kept, so a client that was away can catch up
let lastId = 0;
const recent = [];

export function publish(type, data) {
    const event = { id: ++lastId, type, ...data, at: new Date().toISOString() };
    recent.push(event);
    if (recent.length > 200) recent.shift();
    events.emit(type, event);
}

// The events after the last one a client saw, or null when we can't fill the gap (too old, or the server restarted)
export function eventsAfter(id) {
    if (id > lastId || (recent.length && id < recent[0].id - 1)) return null;
    return recent.filter(e => e.id > id);
}
