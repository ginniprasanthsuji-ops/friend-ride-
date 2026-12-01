import { test, expect } from '@playwright/test';

test.describe('Startup, role selection and navigation behavior', () => {
  test('fresh launch renders public home without uncaught errors; role launcher remains intentionally gated', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('#home')).toBeVisible();
    await expect(page.locator('#roleLauncher')).toBeHidden();
    expect(errors, 'no uncaught errors during startup').toEqual([]);
  });

  for (const role of ['customer', 'driver', 'partner', 'admin']) {
    test(`role selection opens login modal for ${role}`, async ({ page }) => {
      await page.goto('/');
      // Expose the intentionally gated launcher in the test, then exercise the real visible card click.
      await page.locator('#roleLauncher').evaluate(el => { el.classList.remove('hide'); el.classList.add('show'); });
      await page.locator(`#roleLauncher .fr-role-card.${role}`).click();
      await expect(page.locator('#authModal')).toHaveClass(/show/);
      await expect(page.locator('#loginForm')).toBeVisible();
      await expect(page.locator('#registerForm')).toBeHidden();
      expect(await page.evaluate(() => window.selectedRole)).toBe(role);
      await expect(page.locator(`#authModal [data-role="${role}"]`)).toHaveClass(/active/);
      await expect(page.locator('#roleLauncher')).toBeHidden();
    });
  }

  test('registration and login modes switch without losing selected role', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'partner'));
    await page.getByRole('button', { name: /New Customer \/ Driver \/ Partner Registration/i }).click();
    await expect(page.locator('#registerForm')).toBeVisible();
    await expect(page.locator('#loginForm')).toBeHidden();
    expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
    await page.getByRole('button', { name: /Already have an account\? Login/i }).click();
    await expect(page.locator('#loginForm')).toBeVisible();
    await expect(page.locator('#registerForm')).toBeHidden();
    expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
  });

  test('closing auth modal returns to public home and role selection can be retried', async ({ page }) => {
    await page.goto('/');
    await page.locator('#roleLauncher').evaluate(el => { el.classList.remove('hide'); el.classList.add('show'); });
    await page.locator('#roleLauncher .fr-role-card.driver').click();
    await page.locator('#authModal .close').click();
    await expect(page.locator('#authModal')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
    await page.locator('#roleLauncher').evaluate(el => { el.classList.remove('hide'); el.classList.add('show'); });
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
  test('customer missing address gets correct feedback and OTP is not requested', async ({ page }) => {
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
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
    expect(otpRequests).toEqual([]);
  });

  test('driver missing payout/KYC details is blocked before OTP request', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'driver'));
    await page.locator('#regName').fill('Behavior Test Driver');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('Test address');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => {
      if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url());
    });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
    expect(otpRequests).toEqual([]);
  });

  test('partner missing profile/business details is blocked before OTP request', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    await page.locator('#regName').fill('Behavior Test Partner');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('Test address');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => {
      if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url());
    });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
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
