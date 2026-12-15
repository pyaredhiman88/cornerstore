import { COOKIE, readSessionToken } from "../lib/tokens.js";
import { HttpError } from "../lib/HttpError.js";
import { prisma } from "../db.js";

// Authentication: the token from the cookie (web) or an Authorization: Bearer header (the phone app)
export async function requireUser(req, res, next) {
    const header = req.get("Authorization");
    const token = req.cookies?.[COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : null);
    if (!token) throw new HttpError("Please sign in", 401, "NOT_SIGNED_IN");
    // only a session token: a pending two-step token, signed with the same secret, is refused
    const payload = readSessionToken(token);
    if (!payload) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    // a token from before the password last changed is refused: changing it signs out every device
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { passwordChangedAt: true } });
    if (!user || payload.iat * 1000 < (user.passwordChangedAt?.getTime() ?? 0)) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    req.user = { id: payload.sub, role: payload.role };
    next();
}
