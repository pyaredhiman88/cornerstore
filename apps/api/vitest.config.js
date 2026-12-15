import { defineConfig } from "vitest/config";

// The tests' own settings, the test database among them, before any test file loads
process.loadEnvFile(".env.test");

export default defineConfig({
    test: {
        globalSetup: "./test/guard.js",
        fileParallelism: false
    }
});
