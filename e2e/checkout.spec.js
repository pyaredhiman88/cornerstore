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

test("a customer can fill a cart", async ({ page }) => {
    await addFromProductPage(page, "coffee-mug", 2);
    await addFromProductPage(page, "backpack");
    await page.goto("/cart");
    await expect(page.getByRole("link", { name: "Cart, 3 items" })).toBeVisible();
    // subtotal, shipping and total, in that order
    await expect(page.getByRole("definition")).toHaveText(["$69.00", "Free", "$69.00"]);
});

test("a customer can place an order", async ({ page }) => {
    await addFromProductPage(page, "coffee-mug", 2);
    await addFromProductPage(page, "backpack");
    await page.goto("/checkout");
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay now" })).toBeVisible();
});

test("the second customer is told the sneakers sold out", async ({ browser }) => {
    const maya = await browser.newContext({ storageState: "e2e/.auth/maya.json" });
    const sam = await browser.newContext({ storageState: "e2e/.auth/sam.json" });
    const mayaPage = await maya.newPage(), samPage = await sam.newPage();
    for (const p of [mayaPage, samPage]) {
        await addFromProductPage(p, "sneakers");
        await p.goto("/checkout");
        await expect(p.getByRole("button", { name: "Place order" })).toBeEnabled();
    }
    await mayaPage.getByRole("button", { name: "Place order" }).click();
    await expect(mayaPage.getByRole("heading", { name: "Thank you!" })).toBeVisible();
    await samPage.getByRole("button", { name: "Place order" }).click();
    await expect(samPage.getByRole("alert")).toHaveText("Sorry, Sneakers just sold out");
    await expect(samPage).toHaveURL(/\/checkout$/);
});
