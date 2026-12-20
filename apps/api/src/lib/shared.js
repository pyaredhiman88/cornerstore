import { stateRedis as redis } from "./redis.js";

// Small facts that every copy of the API must agree on, each with an end time. With no Redis (our laptops, one copy),
// they live in this process's memory. With one, a failure is thrown: whoever asked decides what it means.
const memory = new Map();

function inMemory(key) {
    const entry = memory.get(key);
    if (entry && entry.ends > Date.now()) return entry.value;
    memory.delete(key);
    return null;
}

export async function keep(key, value, seconds) {
    if (redis) return redis.set(key, value, { EX: seconds });
    memory.set(key, { value, ends: Date.now() + seconds * 1000 });
}

export async function has(key) {
    if (redis) return (await redis.exists(key)) === 1;
    return inMemory(key) !== null;
}

// Read it and remove it, in one step: two requests with the same one-time code can't both get it
export async function take(key) {
    if (redis) return redis.getDel(key);
    const value = inMemory(key);
    memory.delete(key);
    return value;
}

// Add one, and say what it makes. The first one starts the clock
export async function count(key, seconds) {
    if (redis) {
        const [total] = await redis.multi().incr(key).expire(key, seconds, "NX").exec();
        return total;
    }
    const entry = memory.get(key);
    const total = Number(inMemory(key) ?? 0) + 1;
    memory.set(key, { value: total, ends: total === 1 ? Date.now() + seconds * 1000 : entry.ends });
    return total;
}
