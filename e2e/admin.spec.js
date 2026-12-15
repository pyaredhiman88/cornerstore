import { test, expect } from "@playwright/test";

test("a customer sees not found at /admin", async ({ browser }) => {
    const maya = await browser.newContext({ storageState: "e2e/.auth/maya.json" });
    const page = await maya.newPage();
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Sorry, we can't find that page." })).toBeVisible();
    await expect(page.getByText("Dashboard")).toHaveCount(0);
});

test("only the admin has an Admin link", async ({ browser }) => {
    const maya = await (await browser.newContext({ storageState: "e2e/.auth/maya.json" })).newPage();
    const admin = await (await browser.newContext({ storageState: "e2e/.auth/admin.json" })).newPage();
    await maya.goto("/cart");
    await admin.goto("/cart");
    await expect(admin.getByRole("link", { name: "Admin" })).toBeVisible();
    await expect(maya.getByRole("link", { name: "Admin" })).toHaveCount(0);
});
