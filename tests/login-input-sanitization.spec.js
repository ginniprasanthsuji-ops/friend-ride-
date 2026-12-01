import { test, expect } from '@playwright/test';

test('Login phone and OTP inputs strip non-digits and enforce maximum length', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.openAuth('login', 'customer'));
  await page.locator('#loginPhone').fill('ab9876543210xyz');
  await expect(page.locator('#loginPhone')).toHaveValue('9876543210');
  await page.locator('#loginOtp').fill('x12a3456789');
  await expect(page.locator('#loginOtp')).toHaveValue('123456');
});
