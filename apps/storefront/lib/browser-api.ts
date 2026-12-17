// The API's address for code that runs in the browser. In production the API shares the shop's address (Caddy sends
// /api/* to it), so the path alone is enough. NEXT_PUBLIC_API_URL can still point elsewhere, as CI does, but it is
// fixed at `next build`, and the image doesn't set it: unset, it must not turn into "undefined/api/v1".
export const BROWSER_API = (process.env.NEXT_PUBLIC_API_URL ?? "") + "/api/v1";
