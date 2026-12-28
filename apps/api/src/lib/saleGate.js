import client from "prom-client";
import { stateRedis } from "./redis.js";
import { HttpError } from "./HttpError.js";
import { logger } from "../logger.js";

// The doorman for a flash sale: a counter in Redis that every API copy shares. It turns away the people who can't win,
// before they cost the database anything. It only ever decides whether you may TRY: the guarded update in takeStock still
// decides whether you've bought one. If the counter is wrong, it may turn someone away too early, never sell one too many.
const left = productId => `sale:${productId}:left`;

// Redis runs a script as one step, so nothing can come between the check and the change. A product that isn't on sale has
// no key: nothing happens (a plain DECRBY would create the key at -1, and the product would look sold out for ever).
const TAKE = "if redis.call('EXISTS', KEYS[1]) == 1 then return redis.call('DECRBY', KEYS[1], ARGV[1]) end return false";
const GIVE = "if redis.call('EXISTS', KEYS[1]) == 1 then return redis.call('INCRBY', KEYS[1], ARGV[1]) end return false";

const turnedAway = new client.Counter({ name: "sale_turned_away_total", help: "Customers told sold out at the door" });
const noDoorman = new client.Counter({ name: "sale_gate_skipped_total", help: "Orders let through because Redis didn't answer" });

// Before the sale: as many places as there are items
export async function openSale(productId, count) {
    await stateRedis.set(left(productId), String(count));
}

export async function closeSale(productId) {
    await stateRedis.del(left(productId));
}

export async function placesLeft(productId) {
    const n = await stateRedis.get(left(productId));
    return n === null ? null : Number(n);
}

// Give places back: an order that failed after the door, or an unpaid order cancelled
export async function giveBack(items) {
    if (!stateRedis) return;
    for (const i of items) {
        await stateRedis.eval(GIVE, { keys: [left(i.productId)], arguments: [String(i.quantity)] })
            .catch(err => logger.warn({ productId: i.productId, err: err.message }, "sale place not given back"));
    }
}

// At the door. items: [{ productId, quantity }]. Answers with the places taken (give them back if the order fails),
// or says sold out at once. If Redis doesn't answer, there's no doorman: everyone goes on to the database, which is
// slower and still correct.
export async function enterSale(items) {
    if (!stateRedis) return [];
    const taken = [];
    try {
        for (const i of items) {
            const after = await stateRedis.eval(TAKE, { keys: [left(i.productId)], arguments: [String(i.quantity)] });
            if (after === null) continue; // not on sale
            taken.push(i);
            if (after < 0) {
                await giveBack(taken);
                turnedAway.inc();
                throw new HttpError("Sorry, this one sold out in seconds.", 409, "SOLD_OUT", undefined, { product: { id: i.productId } });
            }
        }
        return taken;
    } catch (err) {
        if (err instanceof HttpError) throw err;
        noDoorman.inc();
        logger.warn({ err: err.message }, "sale gate skipped: Redis didn't answer");
        await giveBack(taken);
        return [];
    }
}
