import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config.js";

export const COOKIE = "token";
const FIFTEEN_MINUTES = 15 * 60;

// The session itself is a purpose token too: purpose "session", so a pending two-step token (or any other) can't pass for one
export function signToken(user) {
    return signPurposeToken("session", { sub: user.id, role: user.role, jti: crypto.randomUUID() }, FIFTEEN_MINUTES);
}

export function readSessionToken(token) {
    return readPurposeToken("session", token);
}

// HttpOnly: page JavaScript can't read it. Secure: HTTPS only (in production). Lax: not sent by other sites' forms.
export const cookieOptions = {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: FIFTEEN_MINUTES * 1000
};

// Short-lived tokens for one job each (confirm an email, finish linking Google).
// The purpose is checked, so one can't stand in for another.
export function signPurposeToken(purpose, data, expiresIn) {
    return jwt.sign({ ...data, purpose }, config.JWT_SECRET, { expiresIn });
}

export function readPurposeToken(purpose, token) {
    try {
        // only the algorithm we sign with: a token that names another one, or none, is refused
        const payload = jwt.verify(token ?? "", config.JWT_SECRET, { algorithms: ["HS256"] });
        return payload.purpose === purpose ? payload : null;
    } catch {
        return null;
    }
}
