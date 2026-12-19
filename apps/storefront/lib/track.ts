import { BROWSER_API } from "@/lib/browser-api";

// One small report, sent in the background: sendBeacon hands it to the browser, which delivers it even as the page closes.
// If it fails, nothing happens. Measuring must never slow the shop down or stop a customer.
let last = { key: "", at: 0 };

export function track(kind: "page_view" | "product_view" | "add_to_cart", detail: { productId?: number } = {}) {
  // the same report twice within a second is one event (React runs effects twice in development, and people double click)
  const key = `${kind} ${location.pathname} ${detail.productId ?? ""}`;
  if (key === last.key && Date.now() - last.at < 1000) return;
  last = { key, at: Date.now() };
  try {
    const body = JSON.stringify({ kind, page: location.pathname, referrer: document.referrer || undefined, ...detail });
    navigator.sendBeacon(`${BROWSER_API}/events`, new Blob([body], { type: "application/json" }));
  } catch {
    // no beacon, no report: fine
  }
}
