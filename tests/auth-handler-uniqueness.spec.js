import { test, expect } from '@playwright/test';

test('Authentication and registration handlers have one active declaration each', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const targets = ['verifyLoginOtp', 'sendRegistrationOtp', 'verifyRegistrationOtpAndRegister', 'acceptSession'];
  for (const name of targets) {
    const declaration = new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\(', 'g');
    const count = (scripts.match(declaration) || []).length;
    expect(count, name + ' duplicate declaration count').toBe(1);
  }
  expect(scripts).toContain('function frValidateRegistration');
  expect(scripts).toContain('function frRegistrationFile');
  expect(scripts).toContain('function frUploadRegistrationFile');
});

test('Login and registration modal workflows still open after handler consolidation', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.openAuth('login', 'partner'));
  await expect(page.locator('#authModal')).toHaveClass(/show/);
  await expect(page.locator('#loginForm')).toBeVisible();
  expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
  await page.evaluate(() => window.closeAuth());
  await page.evaluate(() => window.openAuth('register', 'partner'));
  await expect(page.locator('#authModal')).toHaveClass(/show/);
  await expect(page.locator('#registerForm')).toBeVisible();
  expect(await page.evaluate(() => window.selectedRole)).toBe('partner');
});
