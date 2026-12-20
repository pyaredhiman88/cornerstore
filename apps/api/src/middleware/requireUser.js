import { COOKIE } from "../lib/tokens.js";
import { sessionFrom } from "../lib/sessions.js";
import { HttpError } from "../lib/HttpError.js";
import { prisma } from "../db.js";

export const accountClosing = () =>
    new HttpError("This account is being deleted. To keep it, use the link in our email.", 403, "ACCOUNT_CLOSING");

// Authentication: the token from the cookie (web) or an Authorization: Bearer header (the phone app)
export function tokenFrom(req) {
    const header = req.get("Authorization");
    return req.cookies?.[COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : null);
}

export async function requireUser(req, res, next) {
    const token = tokenFrom(req);
    if (!token) throw new HttpError("Please sign in", 401, "NOT_SIGNED_IN");
    // only a session token (a pending two-step token, signed with the same secret, is refused), and not a signed-out one
    const payload = await sessionFrom(token);
    if (!payload) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    // a token from before the password last changed is refused: changing it signs out every device
    const user = await prisma.user.findUnique({
        where: { id: payload.sub }, select: { passwordChangedAt: true, deletionRequestedAt: true, deletedAt: true }
    });
    const stale = payload.iat * 1000 < (user?.passwordChangedAt?.getTime() ?? 0);
    if (!user || user.deletedAt || stale) throw new HttpError("Please sign in again", 401, "NOT_SIGNED_IN");
    // asked to be deleted: locked until the deletion, or until the link in our email keeps the account
    if (user.deletionRequestedAt) throw accountClosing();
    req.user = { id: payload.sub, role: payload.role, signedInAt: payload.iat };
    next();
}
