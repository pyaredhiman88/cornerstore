import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { config } from "../src/config.js";

// Every order and account records which terms were current. The number lives in two places: they must agree.
it("TERMS_VERSION matches the version at the top of the terms page", () => {
    const page = readFileSync(new URL("../../storefront/content/legal/terms.md", import.meta.url), "utf8");
    expect(Number(page.match(/^version: (\d+)$/m)[1])).toBe(config.TERMS_VERSION);
});
