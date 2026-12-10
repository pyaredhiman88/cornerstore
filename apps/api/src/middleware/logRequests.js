import { logger } from "../logger.js";

export function logRequests(req, res, next) {
    const start = Date.now();
    res.on("finish", () => {
        logger.info({
            id: req.id, method: req.method, path: req.originalUrl, status: res.statusCode,
            ms: Date.now() - start, app: req.get("X-App-Version") ?? "unknown"
        }, "request");
    });
    next();
}
