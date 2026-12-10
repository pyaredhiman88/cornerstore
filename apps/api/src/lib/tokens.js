import jwt from "jsonwebtoken";
import { config } from "../config.js";

export const COOKIE = "token";
const FIFTEEN_MINUTES = 15 * 60;

export function signToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, config.JWT_SECRET, { expiresIn: FIFTEEN_MINUTES });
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
        const payload = jwt.verify(token ?? "", config.JWT_SECRET);
        return payload.purpose === purpose ? payload : null;
    } catch {
        return null;
    }
}
