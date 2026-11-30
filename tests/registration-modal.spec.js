import { test, expect } from '@playwright/test';

test('Customer, Driver, Partner registration modal opens for each role', async ({ page }) => {
  await page.goto('/');
  for (const role of ['customer', 'driver', 'partner']) {
    await page.evaluate((r) => window.openAuth('register', r), role);
    const modal = page.locator('#authModal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveClass(/show/);
    await expect(page.locator('#registerForm')).toBeVisible();
    await expect(page.locator('#loginForm')).toBeHidden();
    await expect(page.locator('#authTitle')).toContainText('Registration');
    expect(await page.evaluate(() => window.selectedRole)).toBe(role);
    await page.evaluate(() => window.closeAuth());
  }
});
