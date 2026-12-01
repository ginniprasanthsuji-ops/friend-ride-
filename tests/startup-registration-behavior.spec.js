import { test, expect } from '@playwright/test';

test.describe('Startup, role launcher and navigation behavior', () => {
  test('fresh launch renders role launcher and public home without uncaught errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('#roleLauncher')).toBeVisible();
    await expect(page.locator('#home')).toBeVisible();
    for (const role of ['customer', 'driver', 'partner', 'admin']) {
      const card = page.locator('#roleLauncher .fr-role-card').filter({ has: page.locator('b', { hasText: new RegExp('^' + role + '$', 'i') }) });
      await expect(card).toBeVisible();
      await expect(card).toBeEnabled();
    }
    expect(errors, 'no uncaught errors during startup').toEqual([]);
  });

  for (const role of ['customer', 'driver', 'partner', 'admin']) {
    test(`role card click opens login modal for ${role}`, async ({ page }) => {
      await page.goto('/');
      const card = page.locator(`#roleLauncher .fr-role-card.${role}`);
      await expect(card).toBeVisible();
      await card.click();
      await expect(page.locator('#authModal')).toHaveClass(/show/);
      await expect(page.locator('#loginForm')).toBeVisible();
      await expect(page.locator('#registerForm')).toBeHidden();
      expect(await page.evaluate(() => window.selectedRole)).toBe(role);
      await expect(page.locator(`#authModal [data-role="${role}"]`)).toHaveClass(/active/);
      await expect(page.locator('#roleLauncher')).toBeHidden();
    });
  }

  test('registration mode and login mode switch without losing selected role', async ({ page }) => {
    await page.goto('/');
    await page.locator('#roleLauncher .fr-role-card.partner').click();
    await page.getByRole('button', { name: /New Customer \/ Driver \/ Partner Registration/i }).click();
    await expect(page.locator('#registerForm')).toBeVisible();
    await expect(page.locator('#loginForm')).toBeHidden();
    expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
    await page.getByRole('button', { name: /Already have an account\? Login/i }).click();
    await expect(page.locator('#loginForm')).toBeVisible();
    await expect(page.locator('#registerForm')).toBeHidden();
    expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
  });

  test('closing auth modal returns to role launcher and retry remains available', async ({ page }) => {
    await page.goto('/');
    await page.locator('#roleLauncher .fr-role-card.driver').click();
    await page.locator('#authModal .close').click();
    await expect(page.locator('#authModal')).toBeHidden();
    await expect(page.locator('#roleLauncher')).toBeVisible();
    await page.locator('#roleLauncher .fr-role-card.customer').click();
    await expect(page.locator('#authModal')).toHaveClass(/show/);
    expect(await page.evaluate(() => window.selectedRole)).toBe('customer');
  });

  test('showPage navigation changes visible page and unknown route is safely ignored', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.showPage('explore'));
    await expect(page.locator('#explore')).toBeVisible();
    await expect(page.locator('#home')).toBeHidden();
    await page.evaluate(() => window.showPage('not-a-real-page'));
    await expect(page.locator('#explore')).toBeVisible();
  });
});

test.describe('Registration validation browser behavior', () => {
  test('customer missing address blocks OTP request and shows validation feedback', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'customer'));
    await page.locator('#regName').fill('Behavior Test Customer');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => {
      if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url());
    });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toContainText(/address/i);
    expect(otpRequests).toEqual([]);
  });

  test('admin registration denial is visible and blocks OTP', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'admin'));
    await page.locator('#regName').fill('Admin Behavior Test');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => {
      if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url());
    });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toContainText(/Admin self-registration is not allowed/i);
    expect(otpRequests).toEqual([]);
  });
});
