import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("a wrong password shows an error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("maya@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Email or password is incorrect")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
});

test("a customer can sign in", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("maya@example.com");
    await page.getByLabel("Password").fill("sunshine1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("link", { name: "Hi Maya" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
});

test("a signed-out visitor is sent to login", async ({ page }) => {
    await page.goto("/account/orders");
    await expect(page).toHaveURL(/\/login$/);
});
