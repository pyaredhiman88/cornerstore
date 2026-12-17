import { test as setup, expect } from "@playwright/test";

// Sign in once through the real form, then save the browser's cookies for the other tests
for (const [who, email] of [["maya", "maya@example.com"], ["sam", "sam@example.com"], ["admin", "admin@cornerstore.example"]]) {
    setup(`sign in as ${who}`, async ({ page }) => {
        await page.goto("/login");
        await page.getByLabel("Email", { exact: true }).fill(email);
        await page.getByLabel("Password").fill("sunshine1");
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(page).toHaveURL(/\/account$/);
        await page.context().storageState({ path: `e2e/.auth/${who}.json` });
    });
}
