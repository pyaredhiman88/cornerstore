import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// The page's Content Security Policy: where scripts, styles, images and requests may come from. Anything else is refused.
const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self' http://localhost:3000 ws://localhost:3000",
  "frame-ancestors 'none'",
].join("; ")
// the storefront's pages (Next.js): the home page, sale, products, categories, the shop's information pages, Next's own files
const STOREFRONT = "^/($|sale($|\\?)|search($|\\?)|products/|categories/|terms$|privacy$|returns$|contact$|_next/|__nextjs|sitemap\\.xml|robots\\.txt)"
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // the API's schema file imports zod: use this app's own copy, so the build needs nothing installed in apps/api
  resolve: { dedupe: ["zod"] },
  // the admin form imports the API's product schema, and both apps share ../shared: allow those folders, besides this project
  server: {
    fs: { allow: [".", "../api/src/schemas", "../shared"] },
    // the API serves uploaded images: in development, the dev server passes /uploads on to it
    proxy: {
      "/uploads": "http://localhost:3000",
      // the storefront's browser code calls the API on this same address, as it does in production
      "/api": "http://localhost:3000",
      // the storefront's pages: one address for both apps in development, like one domain in production
      [STOREFRONT]: { target: "http://localhost:3001", ws: true }
    }
  },
  // the built site, served by `vite preview`, as a web host would: with the policy header
  preview: { headers: { "Content-Security-Policy": POLICY } },
  // for the tests: a pretend page in Node, and the setup file that runs before each test file
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.js"],
  },
})
