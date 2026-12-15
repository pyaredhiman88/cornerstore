import { test, expect } from "@playwright/test";

// a visitor: nobody signed in
test.use({ storageState: { cookies: [], origins: [] } });

test("a visitor can browse to a product", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Backpack/ }).click();
    await expect(page).toHaveURL(/\/products\/backpack$/);
    await expect(page.getByRole("heading", { name: "Backpack" })).toBeVisible();
    await expect(page.getByRole("strong")).toHaveText("$45.00");
    // a shared link works too: the same page after a reload
    await page.reload();
    await expect(page.getByRole("heading", { name: "Backpack" })).toBeVisible();
});

test("the Travel category shows its two products", async ({ page }) => {
    await page.goto("/categories/travel");
    await expect(page.getByRole("listitem").filter({ has: page.getByRole("heading") })).toHaveCount(2);
});
