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

  test('Unified 2.1 home exposes Customer Request Center and three service dashboards', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#frUi21CustomerEntry')).toBeVisible();
    await expect(page.locator('#frUnifiedAdditions')).toBeVisible();
    await page.locator('#frUnifiedAdditions').getByRole('button', { name: /Cycle Delivery/i }).click();
    await expect(page.locator('#frUi21Modal')).toBeVisible();
    await expect(page.locator('#frUi21Modal')).toContainText('Cycle Delivery Dashboard');
    await page.getByRole('button', { name: /Close/i }).click();
    await page.locator('#frUnifiedAdditions').getByRole('button', { name: /TASKO/i }).click();
    await expect(page.locator('#frUi21Modal')).toContainText('TASKO Dashboard');
    await page.getByRole('button', { name: /Close/i }).click();
    await page.locator('#frUnifiedAdditions').getByRole('button', { name: /Vidyalaya/i }).click();
    await expect(page.locator('#frUi21Modal')).toContainText('Vidyalaya Dashboard');
  });

  test('Customer request center opens and routes into a service request form', async ({ page }) => {
    await page.goto('/');
    await page.locator('#frUi21CustomerEntry button').click();
    await expect(page.locator('#frUi21Modal')).toContainText('Customer Service Request');
    await page.getByRole('button', { name: /TASKO/i }).click();
    await expect(page.locator('#frUi21Form')).toBeVisible();
    await expect(page.locator('#frUi21Category')).toBeVisible();
    await expect(page.locator('#frUi21Name')).toBeVisible();
    await expect(page.locator('#frUi21Phone')).toBeVisible();
    await expect(page.locator('#frUi21Location')).toBeVisible();
    await expect(page.locator('#frUi21Details')).toBeVisible();
  });

  test('Service request draft saves locally and does not claim server submission', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('fr_unified_ui21_local_requests'));
    await page.evaluate(() => window.frUi21Module('Cycle Delivery', 'request'));
    await page.locator('#frUi21Name').fill('UI Test Customer');
    await page.locator('#frUi21Phone').fill('9876543210');
    await page.locator('#frUi21Location').fill('Tekkali');
    await page.locator('#frUi21Details').fill('Test pickup request');
    await page.locator('#frUi21Form button[type=submit]').click();
    await expect(page.locator('#frUi21Status')).toContainText(/saved locally/i);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fr_unified_ui21_local_requests') || '[]'));
    expect(saved).toHaveLength(1);
    expect(saved[0].service).toBe('Cycle Delivery');
    expect(saved[0].details).toBe('Test pickup request');
  });

  test('Customer service request list safely renders text and deletes saved drafts', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('fr_unified_ui21_local_requests', JSON.stringify([{
      id:'local-safe-1', service:'TASKO', category:'Repair / Technician',
      name:'Test User', phone:'9876543210', location:'Tekkali',
      details:'<img src=x onerror=alert(1)>', created:'test timestamp', when:''
    }])));
    await page.evaluate(() => window.frUi21Module('TASKO', 'queue'));
    await expect(page.locator('#frUi21Content')).toContainText('<img src=x onerror=alert(1)>');
    await expect(page.locator('#frUi21Content img')).toHaveCount(0);
    await page.locator('[data-fr-ui21-delete="local-safe-1"]').click();
    await expect(page.locator('#frUi21Content')).toContainText('No saved requests yet');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('fr_unified_ui21_local_requests') || '[]'));
    expect(stored).toHaveLength(0);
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
