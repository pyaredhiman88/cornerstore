import { logger } from "../logger.js";

// One line for each event an attacker causes more often than a customer: structured, so a machine can count them.
// Ids and addresses only: never a password, a token or a cookie.
export function securityEvent(req, type, details = {}) {
    logger.warn({
        security: type, userId: req.user?.id ?? null, ip: req.ip,
        route: req.method + " " + req.baseUrl + (req.route?.path ?? ""), ...details
    }, "security event");
}
