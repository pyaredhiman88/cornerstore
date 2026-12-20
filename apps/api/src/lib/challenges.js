import crypto from "node:crypto";
import { keep, take } from "./shared.js";

// Each challenge is used once: taking it removes it. Kept for five minutes, where every copy of the API can find it.
const FIVE_MINUTES = 5 * 60;

export async function keepChallenge(challenge) {
    const id = crypto.randomUUID();
    await keep(`challenge:${id}`, challenge, FIVE_MINUTES);
    return id;
}

export function takeChallenge(id) {
    return take(`challenge:${id}`);
}
