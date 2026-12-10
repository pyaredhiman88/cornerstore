import crypto from "node:crypto";

// Each challenge is used once: taking it removes it. Kept for five minutes.
const challenges = new Map();
const FIVE_MINUTES = 5 * 60 * 1000;

export function keepChallenge(challenge) {
    const id = crypto.randomUUID();
    challenges.set(id, { challenge, expires: Date.now() + FIVE_MINUTES });
    return id;
}

export function takeChallenge(id) {
    const entry = challenges.get(id);
    challenges.delete(id);
    return entry && entry.expires > Date.now() ? entry.challenge : null;
}
