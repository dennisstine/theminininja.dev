import { expect, test } from "@playwright/test";

test("home page renders character sheet and terminal commands", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /MINI NINJA/i })).toBeVisible();
    await expect(page.getByText("ROLE")).toBeVisible();
    await expect(page.getByText("100% Remote")).toBeVisible();

    const input = page.locator("#shell-input");
    await input.fill("hex");
    await input.press("Enter");

    await expect(page.locator("#shell-log")).toContainText("4d.69.6e.69.20.4e.69.6e.6a.61");
});

test("about page opens and closes stack modal via Escape", async ({ page }) => {
    await page.goto("/about");

    await page.getByRole("button", { name: /AMAZON WEB SERVICES/i }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("EC2, Lambda, Elastic Beanstalk");

    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
});