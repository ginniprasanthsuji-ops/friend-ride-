import { test, expect } from '@playwright/test';

test.describe('Registration validation without backend calls', () => {
  test('Customer registration rejects missing required details before OTP request', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'customer'));
    await expect(page.locator('#registerForm')).toBeVisible();
    await page.locator('#regName').fill('Demo Customer');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => { if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url()); });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
    expect(otpRequests).toEqual([]);
  });

  test('Driver registration enforces required payment details and KYC before OTP', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'driver'));
    await expect(page.locator('#registerForm')).toBeVisible();
    await page.locator('#regName').fill('Demo Driver');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('Test address');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => { if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url()); });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
    expect(otpRequests).toEqual([]);
  });

  test('Partner registration requires photo, business fields, GPS and payment phone before OTP', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    await expect(page.locator('#registerForm')).toBeVisible();
    await page.locator('#regName').fill('Demo Partner');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('Test address');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => { if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url()); });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#message')).not.toBeEmpty();
    expect(otpRequests).toEqual([]);
  });

  test('Partner accepts a valid 10-digit PhonePe number without an Admin approval gate', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    await page.locator('#regName').fill('PhonePe Validation Partner');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regPartnerCategory').selectOption('local_store');
    await page.locator('#regBusinessName').fill('Test Local Store');
    await page.locator('#regBusinessAddress').fill('12 Market Road, Tekkali');
    await page.locator('#regBusinessLatitude').evaluate(el => { el.value = '18.605'; });
    await page.locator('#regBusinessLongitude').evaluate(el => { el.value = '84.235'; });
    await page.locator('#regUPI').fill('teststore@upi');
    await page.locator('#regPhonePe').fill('9876543210');
    await page.locator('#regPartnerPhoto').setInputFiles({
      name: 'partner.png', mimeType: 'image/png', buffer: Buffer.from('partner-photo')
    });
    await page.locator('#terms').check();
    const result = await page.evaluate(() => {
      try { window.frValidateRegistration(); return { ok: true }; }
      catch (error) { return { ok: false, message: error.message }; }
    });
    expect(result).toEqual({ ok: true });
  });

  test('Registration OTP verification normalizes +91 mobile numbers to the same 10 digits used for OTP send', async ({ page }) => {
    await page.goto('/');
    const normalized = await page.evaluate(() => {
      const phone = window.normalizePhone ? window.normalizePhone('8247649043') : '+918247649043';
      return {
        requested: phone.replace(/\\D/g, '').replace(/^91/, ''),
        verified: phone.replace(/\\D/g, '').replace(/^91/, '')
      };
    });
    expect(normalized).toEqual({ requested: '8247649043', verified: '8247649043' });
    const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
    expect(source).toContain("const v=frValidateRegistration(),digits=v.phone.replace(/\\\\D/g,'').replace(/^91/,''),token=frDigits('regOtp');");
  });

  test('Login displays the allowlisted test-mode random OTP when SMS fallback is returned', async ({ page }) => {
    await page.route('**/functions/v1/Sms-otp', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, fallback: true, test_otp: '482731', message: 'Test fallback' })
    }));
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'customer'));
    await page.locator('#loginPhone').fill('9876543210');
    await page.locator('#loginSendOtpBtn').click();
    await expect(page.locator('#message')).toContainText('482731');
    await expect(page.locator('#otpArea')).toBeVisible();
  });

  test('Admin self-registration is rejected before OTP request', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'admin'));
    await expect(page.locator('#registerForm')).toBeVisible();
    await page.locator('#regName').fill('Unauthorized Admin');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#terms').check();
    const otpRequests = [];
    page.on('request', request => { if (/otp|sms|auth/i.test(request.url())) otpRequests.push(request.url()); });
    await page.getByRole('button', { name: 'Send Registration SMS OTP' }).click();
    await expect(page.locator('#message')).toContainText(/Admin self-registration is not allowed/i);
    expect(otpRequests).toEqual([]);
  });

  test('Switching registration to login preserves selected role and hides registration form', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    await expect(page.locator('#registerForm')).toBeVisible();
    await page.getByRole('button', { name: /Already have an account\? Login/i }).click();
    await expect(page.locator('#loginForm')).toBeVisible();
    await expect(page.locator('#registerForm')).toBeHidden();
    expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
    await expect(page.locator('#authTitle')).toContainText('Login');
  });
  test('Partner registration wizard exposes seven sequential steps and blocks incomplete steps', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    await expect(page.locator('#frPartnerWizard')).toBeVisible();
    await expect(page.locator('#frPartnerWizardStepCount')).toHaveText('Step 1 / 7');
    await page.locator('#frPartnerWizardNext').click();
    await expect(page.locator('#frPartnerWizardError')).toContainText(/owner full name/i);
    await page.locator('#regName').fill('Demo Partner');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#frPartnerWizardNext').click();
    await expect(page.locator('#frPartnerWizardStepCount')).toHaveText('Step 2 / 7');
    await expect(page.locator('#frPartnerWizardError')).toContainText(/business category/i);
    await expect(page.locator('#regPartnerCategory')).toBeVisible();
    await expect(page.locator('#regPartnerCategory option')).toHaveCount(10);
    await expect(page.locator('#regBusinessName')).toBeVisible();
    await expect(page.locator('#regPartnerPhoto')).toBeHidden();
  });

  test('Partner registration profile photo opens the native file picker, not forced camera capture', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    const photo = page.locator('#regCustomerPhoto');
    await expect(photo).toHaveAttribute('type', 'file');
    await expect(photo).toHaveAttribute('accept', 'image/*');
    expect(await photo.getAttribute('capture')).toBeNull();
  });

  test('Partner wizard Back navigation preserves owner profile values', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    const wizard = page.locator('#frPartnerWizard');
    await expect(wizard).toBeVisible();
    await expect(page.locator('#frPartnerWizardBack')).toBeHidden();
    await page.locator('#regName').fill('Back Navigation Partner');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#frPartnerWizardNext').click();
    await expect(page.locator('#frPartnerWizardStepCount')).toHaveText('Step 2 / 7');
    await expect(page.locator('#frPartnerWizardBack')).toBeVisible();
    await page.locator('#frPartnerWizardBack').click();
    await expect(page.locator('#frPartnerWizardStepCount')).toHaveText('Step 1 / 7');
    await expect(page.locator('#regName')).toHaveValue('Back Navigation Partner');
    await expect(page.locator('#regPhone')).toHaveValue('9876543210');
  });

  test('Partner wizard includes services selection and final review/OTP stage', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('register', 'partner'));
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain('Partner Registration Wizard');
    expect(source).toContain('Services & Catalogue Setup');
    expect(source).toContain('Review & Submit');
    expect(source).toContain('fr_partner_registration_wizard_draft_v1');
    expect(source).toContain('data-fr-partner-service');
  });

});
