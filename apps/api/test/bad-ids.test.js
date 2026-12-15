import { beforeAll, describe, expect, it } from "vitest";
import { listRoutes } from "./routes.js";
import { loginAs, resetDatabase } from "./helpers.js";

// Every route with something in its path, sent the word "banana" there.
// A 400 or a 404 is a fine answer. A 500 means our code was surprised.
const withParams = listRoutes().filter(r => r.path.includes("/:"));

describe("a path that isn't what the route expects", () => {
    let admin;
    beforeAll(async () => {
        await resetDatabase();
        admin = await loginAs("admin@cornerstore.example");
    });

    it.each(withParams)("$method $path", async ({ method, path }) => {
        const res = await admin[method](path.replace(/:\w+/g, "banana")).send({});
        expect(res.status).toBeLessThan(500);
    });
});
