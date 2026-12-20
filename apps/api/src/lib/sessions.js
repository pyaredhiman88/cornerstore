import { keep, has } from "./shared.js";
import { readSessionToken } from "./tokens.js";
import { HttpError } from "./HttpError.js";
import { logger } from "../logger.js";

// Signing out ends the token itself, on every copy of the API. Remembered only until the token would have run out anyway.
export async function endSession(token) {
    const session = readSessionToken(token);
    if (!session) return;
    const secondsLeft = session.exp - Math.floor(Date.now() / 1000);
    if (secondsLeft <= 0) return;
    try {
        await keep(`signed-out:${session.jti}`, "1", secondsLeft);
    } catch (err) {
        // the browser still loses its cookie; only a stolen copy would work, until it runs out
        logger.error({ err: err.message }, "signed out here, but the token itself still works");
    }
}

// The session in this token, or null when it isn't one, it's too old, or it was signed out
export async function sessionFrom(token) {
    const session = readSessionToken(token);
    if (!session) return null;
    try {
        return (await has(`signed-out:${session.jti}`)) ? null : session;
    } catch (err) {
        // we can't ask. A customer carries on: their token ends in minutes. An admin waits: a stolen admin token is worse.
        logger.error({ err: err.message, role: session.role }, "can't check signed-out tokens");
        if (session.role === "admin") throw new HttpError("Please try again in a moment", 503, "TRY_AGAIN");
        return session;
    }
}
