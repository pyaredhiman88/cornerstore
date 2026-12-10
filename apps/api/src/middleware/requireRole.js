import { prisma } from "../db.js";
import { HttpError } from "../lib/HttpError.js";

// Authorization. Runs after requireUser. For admin, the role is read fresh from the database,
// so an admin who is demoted loses access on their next request, not when their token expires.
export function requireRole(role) {
    return async function (req, res, next) {
        let current = req.user.role;
        if (role === "admin") {
            const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true } });
            current = user?.role;
        }
        if (current !== role) {
            throw new HttpError("You don't have permission to do that", 403, "FORBIDDEN");
        }
        next();
    };
}
