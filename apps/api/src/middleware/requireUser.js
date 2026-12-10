import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { COOKIE } from "../lib/tokens.js";
import { HttpError } from "../lib/HttpError.js";

// Authentication: the token from the cookie (web) or an Authorization: Bearer header (the phone app)
export function requireUser(req, res, next) {
    const header = req.get("Authorization");
    const token = req.cookies?.[COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : null);
    if (!token) throw new HttpError("Please sign in", 401, "NOT_SIGNED_IN");
    try {
        const payload = jwt.verify(token, config.JWT_SECRET);
        req.user = { id: payload.sub, role: payload.role };
    } catch {
        throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    }
    next();
}
