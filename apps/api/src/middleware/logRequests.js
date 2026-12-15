import { logger } from "../logger.js";
import { securityEvent } from "../lib/securityEvent.js";

// Some addresses carry a secret (the sign in link, the email check): the log keeps the route, never the secret
const hideSecrets = url => url.replace(/(\/auth\/link\/)[^/?#]+/, "$1[hidden]").replace(/([?&]token=)[^&#]+/g, "$1[hidden]");

export function logRequests(req, res, next) {
    const start = Date.now();
    res.on("finish", () => {
        logger.info({
            id: req.id, method: req.method, path: hideSecrets(req.originalUrl), status: res.statusCode,
            ms: Date.now() - start, app: req.get("X-App-Version") ?? "unknown"
        }, "request");
        // refused by a guard, or by a rate limit
        if ([403, 429].includes(res.statusCode)) securityEvent(req, "refused." + res.statusCode);
    });
    next();
}
