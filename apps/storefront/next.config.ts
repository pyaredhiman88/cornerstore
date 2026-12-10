import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    // the stylesheet arrives inside the HTML: no second request before the first paint
    inlineCss: true,
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Apple's file has no extension: say it's JSON
  async headers() {
    return [{ source: "/.well-known/apple-app-site-association", headers: [{ key: "Content-Type", value: "application/json" }] }];
  },
  // photos the admin uploads live on the API: serve them through our own address
  async rewrites() {
    return [{ source: "/uploads/:path*", destination: `${process.env.API_URL}/uploads/:path*` }];
  },
  turbopack: {
    // the apps folder is the root, so the storefront can import ../shared
    root: path.join(import.meta.dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
