import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
    testDir: "./e2e",
    reporter: "html",
    // the browser tests share one test database: one test at a time
    workers: 1,
    // on GitHub (CI is set to true there): try a failed test twice more, and refuse a leftover test.only
    retries: process.env.CI ? 2 : 0,
    forbidOnly: !!process.env.CI,
    use: {
        baseURL: "http://localhost:5173",
        trace: "on-first-retry"
    },
    projects: [
        // signs in once as Maya, Sam and the admin, and saves their cookies for the other tests
        { name: "setup", testMatch: /auth\.setup\.js/ },
        { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
        { name: "webkit", use: { ...devices["Desktop Safari"] }, dependencies: ["setup"] }
    ],
    // the whole shop, on the test database: the API, the storefront's pages and the React app
    webServer: [
        { command: "npm run test:reset && npm run start:test", cwd: "apps/api", url: "http://localhost:3000/api/v1/products" },
        { command: "npx next dev -p 3001", cwd: "apps/storefront", url: "http://localhost:3001", timeout: 120_000 },
        { command: "npx vite --port 5173 --strictPort", cwd: "apps/web", url: "http://localhost:5173/cart" }
    ]
});
