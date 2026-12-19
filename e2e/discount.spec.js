import { test, expect } from "@playwright/test";
import { execSync } from "node:child_process";

// This file changes data: back to the seed before every test, one test at a time
test.describe.configure({ mode: "serial" });
test.beforeEach(() => { execSync("npm run test:reset", { cwd: "apps/api", stdio: "ignore" }); });
test.use({ storageState: "e2e/.auth/maya.json" });

async function addFromProductPage(page, slug, times = 1) {
    await page.goto(`/products/${slug}`);
    for (let i = 0; i < times; i++) {
        // the button saves to the server too: wait for that answer before going on
        const saved = page.waitForResponse(res => res.url().endsWith("/cart/merge"));
        await page.getByRole("button", { name: "Add to cart" }).click();
        await saved;
    }
}

test("a customer can apply WELCOME10 and place the order at the lower total", async ({ page }) => {
    // two backpacks: 9000 cents, over the free-shipping line, and ten percent off is a whole $9
    await addFromProductPage(page, "backpack", 2);
    await page.goto("/checkout");
    // subtotal, shipping, tax and total, in that order (the tests' stand-in tax service says no tax)
    await expect(page.getByRole("definition")).toHaveText(["$90.00", "Free", "$0.00", "$90.00"]);

    await page.getByLabel("Discount code").fill("WELCOME10");
    await page.getByRole("button", { name: "Apply" }).click();
    // the page has a second live region outside the order summary
    await expect(page.getByRole("complementary").getByRole("status")).toHaveText("Discount code WELCOME10 applied: 10% off");
    // subtotal, shipping, discount, tax and total
    await expect(page.getByRole("definition")).toHaveText(["$90.00", "Free", "−$9.00", "$0.00", "$81.00"]);

    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay now" })).toBeVisible();
});
