import { app } from "../src/app.js";

// Every route the app really has, as "METHOD /path", read from Express's own router
export function listRoutes(stack = app.router.stack, prefix = "") {
    const routes = [];
    for (const layer of stack) {
        if (layer.route) {
            for (const method of Object.keys(layer.route.methods)) {
                routes.push({ method, path: prefix + layer.route.path });
            }
        } else if (layer.handle.stack) {
            routes.push(...listRoutes(layer.handle.stack, prefix + (layer.rawPath ?? "")));
        }
    }
    return routes;
}
