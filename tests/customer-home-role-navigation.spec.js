import { test, expect } from '@playwright/test';

test.describe('Customer home hierarchy and role-aware auth UI', () => {
  test('primary services are immediately visible in the requested order', async ({ page }) => {
    await page.goto('/');
    const labels = await page.locator('#home .fr-home-service-grid > .fr-home-service').evaluateAll(nodes =>
      nodes.map(node => node.querySelector('b')?.textContent?.trim() || '')
    );
    expect(labels.slice(0, 6)).toEqual([
      'Ride Booking',
      'Food Delivery',
      'Friend Mart',
      'Parcel Services',
      'Laundry',
      'Home Services'
    ]);
  });

  test('customer home keeps partner join access compact and removes subscription clutter', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#frJoinPartnerHub')).toBeAttached();
    await expect(page.locator('#frJoinPartnerHub summary')).toContainText('Join as Driver / Partner');
    await expect(page.locator('#home .join-card')).toHaveCount(0);
    await expect(page.locator('#home #frSubscriptionBadgeHub')).toHaveCount(0);
  });

  test('bottom navigation remains the five locked customer destinations', async ({ page }) => {
    await page.goto('/');
    const labels = await page.locator('nav.bottom.premium-bottom > button').allTextContents();
    expect(labels.map(label => label.trim())).toEqual(['🏠Home', '☷Services', '🧾Orders', '🎧Help', '👤Account']);
  });

  test('login remains two-stage and role-specific registration label is correct', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'partner'));
    await expect(page.locator('#loginPhone')).toBeVisible();
    await expect(page.locator('#otpArea')).toBeHidden();
    await expect(page.locator('#loginRegisterSwitchBtn')).toHaveText('New Partner Registration');
    await expect(page.locator('#loginPhone').locator('xpath=..')).toContainText('Step 1');
    await expect(page.locator('#otpArea')).toContainText('Step 2');
  });

  test('admin access remains role-specific rather than a customer dashboard option', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.openAuth('login', 'admin'));
    expect(await page.evaluate(() => window.selectedRole)).toBe('admin');
    await expect(page.locator('#authTitle')).toHaveText('Admin Portal Login');
    await expect(page.locator('#loginRegisterSwitchBtn')).toHaveText('Admin access is invitation-only');
  });
  test('manual area selection works when location permission is denied', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: { getCurrentPosition: (_success, error) => error({ code: 1 }) }
      });
    });
    await page.goto('/');
    await page.evaluate(() => window.frOpenLocationPicker());
    await expect(page.locator('#frManualLocationInput')).toBeVisible();
    await page.locator('#frManualLocationInput').fill('Tekkali, Srikakulam');
    await page.locator('#frLocationSave').click();
    await expect(page.locator('#homeLocationText')).toContainText('Tekkali, Srikakulam');
    expect(await page.evaluate(() => localStorage.getItem('frManualServiceArea'))).toBe('Tekkali, Srikakulam');
  });

});
