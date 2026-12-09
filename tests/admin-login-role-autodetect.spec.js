import { test, expect } from '@playwright/test';

test('OTP login auto-detects authenticated account role regardless of role picker', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const start = scripts.indexOf('async function acceptSession(');
  expect(start).toBeGreaterThan(-1);
  const body = scripts.slice(start, scripts.indexOf('\n}', start) + 2);
  expect(body).toContain("sb.from('admin_users').select('user_id').eq('user_id',authUser.id).maybeSingle()");
  expect(body).toContain("if(adminCheck.data){\n    role='admin';\n    selectedRole='admin';");
  expect(body).toContain('OTP-authenticated profile role is authoritative for every non-admin account');
  expect(body).toContain('selectedRole=role;');
  expect(body).not.toContain('selectedRole!==role');
  expect(body).not.toContain('Please select '+"'"+'selectedRole');
});


test('Admin role cannot open self-registration from the login modal', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.openAuth('register', 'admin'));
  await expect(page.locator('#authTitle')).toHaveText('Admin Portal Login');
  await expect(page.locator('#loginForm')).toBeVisible();
  await expect(page.locator('#registerForm')).toBeHidden();
  await expect(page.locator('#loginRegisterSwitchBtn')).toBeHidden();
});


test('Admin service zone manager exposes per-service coverage controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frAdminServiceZones')).toBeAttached();
  await expect(page.locator('#frZoneCode')).toBeAttached();
  await expect(page.locator('#frZonePincodes')).toBeAttached();
  await expect(page.locator('#frZoneServiceChoices input[value="ride"]')).toBeAttached();
  await expect(page.locator('#frZoneServiceChoices input[value="laundry"]')).toBeAttached();
  await expect(page.locator('#frZoneServiceChoices input[value="home_services"]')).toBeAttached();
});
