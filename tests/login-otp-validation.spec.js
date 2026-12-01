import { test, expect } from '@playwright/test';

test.describe('Login OTP validation without backend calls', () => {
  test('Login modal opens with customer role and OTP controls', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    await expect(page.locator('#authModal')).toHaveClass(/show/);
    await expect(page.locator('#loginForm')).toBeVisible();
    await expect(page.locator('#registerForm')).toBeHidden();
    await expect(page.locator('#loginPhone')).toBeVisible();
    await expect(page.locator('#loginOtp')).toBeVisible();
    expect(await page.evaluate(() => window.selectedRole)).toBe('customer');
  });

  test('Invalid phone number is rejected before sending OTP', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    await page.locator('#loginPhone').fill('12345');
    await page.getByRole('button', { name: 'Send SMS OTP' }).click();
    await expect(page.locator('#message')).toContainText(/Enter a valid 10-digit mobile number/i);
  });

  test('Malformed OTP is rejected before verification request', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    await page.locator('#loginPhone').fill('9876543210');
    await page.locator('#loginOtp').fill('12');
    await page.getByRole('button', { name: 'Verify OTP & Continue' }).click();
    await expect(page.locator('#message')).toContainText(/Enter a valid 10-digit mobile number and 6-digit OTP/i);
  });

  test('Role switching updates selected role and keeps login form visible', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    for (const role of ['driver', 'partner', 'admin']) {
      await page.evaluate((r) => window.chooseRole ? window.chooseRole(r) : chooseRole(r), role);
      expect(await page.evaluate(() => window.selectedRole)).toBe(role);
      await expect(page.locator('#loginForm')).toBeVisible();
      await expect(page.locator('#registerForm')).toBeHidden();
    }
  });

  test('Admin login action selects admin role and shows admin guidance', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    await page.getByRole('button', { name: /Admin OTP Login/i }).click();
    expect(await page.evaluate(() => window.selectedRole)).toBe('admin');
    await expect(page.locator('#message')).toContainText(/Admin has not yet approved this mobile number/i);
  });
});
