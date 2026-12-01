import { test, expect } from '@playwright/test';

test.describe('OTP phone consistency checks without backend calls', () => {
  test('Login OTP cannot be verified against a different phone than the requested number', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      frRequestedLoginPhone = '9876543210';
      window.openAuth('login', 'customer');
    });
    await page.locator('#loginPhone').fill('9123456789');
    await page.locator('#loginOtp').fill('123456');
    await page.getByRole('button', { name: 'Verify OTP & Continue' }).click();
    await expect(page.locator('#message')).toContainText(/Verify the OTP sent to this mobile number/i);
  });

  test('Registration OTP cannot be verified against a different phone than the requested number', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      frRequestedRegPhone = '9876543210';
      window.openAuth('register', 'customer');
    });
    await page.locator('#regName').fill('Demo Customer');
    await page.locator('#regPhone').fill('9123456789');
    await page.locator('#regAddress').fill('Test address');
    await page.locator('#regOtp').fill('123456');
    await page.locator('#terms').check();
    await page.getByRole('button', { name: /Verify OTP & Complete Registration/i }).click();
    await expect(page.locator('#message')).toContainText(/Use the same mobile number that requested the OTP/i);
  });
});
