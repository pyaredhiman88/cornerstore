import type { MetadataRoute } from "next";
import { connection } from "next/server";

const SITE = process.env.SITE_URL ?? "http://localhost:5173";

// A request to polite crawlers, not a lock: the server still checks who you are on every private page
export default async function robots(): Promise<MetadataRoute.Robots> {
  // read SHOP_ENV per request: built ahead of time, it would hold the build's value, and the build never sets it
  await connection();
  // anywhere but the live shop (this laptop, a test server): keep every crawler out
  if (process.env.SHOP_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/cart", "/checkout", "/account", "/admin"] },
    sitemap: `${SITE}/sitemap.xml`
  };
}
