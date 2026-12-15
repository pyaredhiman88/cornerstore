import type { MetadataRoute } from "next";

const SITE = process.env.SITE_URL ?? "http://localhost:5173";

// A request to polite crawlers, not a lock: the server still checks who you are on every private page
export default function robots(): MetadataRoute.Robots {
  // anywhere but the live shop (this laptop, a test server): keep every crawler out
  if (process.env.SHOP_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/cart", "/checkout", "/account", "/admin"] },
    sitemap: `${SITE}/sitemap.xml`
  };
}
