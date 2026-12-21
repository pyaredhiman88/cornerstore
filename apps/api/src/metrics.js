import http from "node:http";
import client from "prom-client";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { pool } from "./db.js";

// Node's own vital signs: processor time, memory, event loop lag
client.collectDefaultMetrics();

// how long each request took, sorted into buckets: from the buckets, Prometheus works out P95
const duration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "How long each request took",
    labelNames: ["method", "route", "status"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5, 10]
});

// The pool: lines in use, and requests waiting for one
new client.Gauge({ name: "db_pool_in_use", help: "Connections lent out", collect() { this.set(pool.totalCount - pool.idleCount); } });
new client.Gauge({ name: "db_pool_waiting", help: "Requests waiting for a connection", collect() { this.set(pool.waitingCount); } });

// The route's pattern (/api/v1/products/:id), never the real address: one line per route, not one per product
function routeOf(req) {
    // a route can have several paths (Bull Board's do), or a pattern that isn't text: one name for all of them
    if (!req.route || typeof req.route.path !== "string") return req.route ? req.baseUrl + "/*" : "unmatched";
    const pattern = req.route.path.split("/").filter(Boolean);
    const address = req.originalUrl.split("?")[0].split("/").filter(Boolean);
    return "/" + [...address.slice(0, address.length - pattern.length), ...pattern].join("/");
}

export function measureRequests(req, res, next) {
    const stop = duration.startTimer();
    res.on("finish", () => stop({ method: req.method, route: routeOf(req), status: res.statusCode }));
    next();
}

// A port of its own, inside the private network only: this page tells a stranger our routes and our traffic
export function startMetrics() {
    http.createServer(async (req, res) => {
        res.setHeader("Content-Type", client.register.contentType);
        res.end(await client.register.metrics());
    }).listen(config.METRICS_PORT, () => logger.info(`Metrics on port ${config.METRICS_PORT}`));
}
