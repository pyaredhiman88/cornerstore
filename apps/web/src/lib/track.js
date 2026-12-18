// The same small report as the storefront's: in the background, and a failure changes nothing
export function track(kind, detail = {}) {
    try {
        const body = JSON.stringify({ kind, page: location.pathname, ...detail });
        navigator.sendBeacon(
            import.meta.env.VITE_API_URL + "/api/v1/events",
            new Blob([body], { type: "application/json" })
        );
    } catch {
        // no beacon, no report
    }
}
