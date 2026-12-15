import { listRoutes } from "./routes.js";

// One table row per route under /api/v1, for docs/security/route-review.md
for (const { method, path } of listRoutes()) {
    if (path.startsWith("/api/v1")) console.log(`| ${method.toUpperCase()} ${path} | | | | |`);
}
