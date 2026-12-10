import { config } from "../config.js";
import { logger } from "../logger.js";

// Tell the storefront that a product changed, so it throws its cached copy away.
// If the storefront is down, the save still counts: its cache runs out within the hour anyway.
export async function refreshStorefront(id) {
    try {
        const response = await fetch(`${config.STOREFRONT_URL}/api/revalidate`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-revalidate-secret": config.REVALIDATE_SECRET },
            body: JSON.stringify({ id })
        });
        if (!response.ok) logger.warn({ id, status: response.status }, "storefront refresh refused");
    } catch (err) {
        logger.warn({ id, err: err.message }, "storefront not reachable");
    }
}
