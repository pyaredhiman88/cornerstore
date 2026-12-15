import { test, expect } from "@playwright/test";

test("the home page shows the products", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Cornerstore" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ has: page.getByRole("heading") })).toHaveCount(6);
});

test("a visitor can open a category", async ({ page }) => {
    await page.goto("/categories/travel");
    await expect(page.getByRole("heading", { name: "Backpack" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Laptop" })).not.toBeVisible();
});
