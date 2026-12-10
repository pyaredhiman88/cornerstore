import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // the admin form imports the API's product schema, and both apps share ../shared: allow those folders, besides this project
  server: {
    fs: { allow: [".", "../api/src/schemas", "../shared"] },
    // the API serves uploaded images: in development, the dev server passes /uploads on to it
    proxy: {
      "/uploads": "http://localhost:3000",
      // the storefront's pages: one address for both apps in development, like one domain in production
      "^/($|sale($|\\?)|products/|categories/|_next/|__nextjs|sitemap\\.xml|robots\\.txt)": { target: "http://localhost:3001", ws: true }
    }
  },
})
