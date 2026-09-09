import { test, expect } from "@playwright/test";

test.describe("Authentication flow", () => {
  test("login page loads correctly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("h1")).toContainText("بصیر نو");
    // Two-tab login: the default password tab exposes a #login-username
    // text field (accepts national ID / phone / email) + password.
    await expect(page.locator('#login-username')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
  });

  test("shows error for invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill('#login-username', "wrong@test.com");
    await page.fill('#login-password', "wrongpass");
    await page.click('button[type="submit"]');
    await expect(page.locator("text=نام کاربری یا رمز عبور اشتباه")).toBeVisible({
      timeout: 10000,
    });
  });

  test("login with demo account and access dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.fill('#login-username', "student@baseerno.ir");
    await page.fill('#login-password', "123456");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/dashboard", { timeout: 10000 });
    await expect(page.locator("text=داشبورد")).toBeVisible();
  });

  test("login via national-ID username works", async ({ page }) => {
    // Seeded student u_student_1 has nationalId 0084579129 / password 123456.
    await page.goto("/login");
    await page.fill('#login-username', "0084579129");
    await page.fill('#login-password', "123456");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/dashboard", { timeout: 10000 });
  });

  test("SMS login tab shows phone field and send button", async ({ page }) => {
    await page.goto("/login");
    await page.click('button[role="tab"]:has-text("ورود با پیامک")');
    await expect(page.locator('#otp-phone')).toBeVisible();
    await expect(page.locator('button[type="submit"]:has-text("دریافت کد تأیید")')).toBeVisible();
  });

  test("register page loads correctly", async ({ page }) => {
    await page.goto("/register");
    await expect(page.locator("h1")).toContainText("بصیر نو");
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("forgot password page loads correctly", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.locator("h1")).toContainText("بازیابی رمز عبور");
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
