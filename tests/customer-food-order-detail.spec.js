import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fr_onboarding_completed_v2', '1');
  });
});

test('customer Food Delivery bookings expose the order-detail screen hook', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#orders')).toHaveCount(1);
  await expect(page.locator('#frCustomerAllBookings')).toHaveCount(1);
  const available = await page.evaluate(() => ({
    open: typeof window.frOpenFoodOrderDetail,
    refresh: typeof window.frRefreshFoodOrderDetail,
    close: typeof window.frCloseFoodOrderDetail
  }));
  expect(available).toEqual({ open: 'function', refresh: 'function', close: 'function' });
  await expect(page.locator('#fr-food-order-detail-ui-v1')).toHaveCount(1);
  await expect(page.locator('#fr-food-order-detail-script-v1')).toHaveCount(1);
});

test('Food order detail view refuses to open without a signed-in customer', async ({ page }) => {
  await page.goto('/');
  let alertText = '';
  page.once('dialog', async dialog => {
    alertText = dialog.message();
    await dialog.accept();
  });
  await page.evaluate(() => window.frOpenFoodOrderDetail('00000000-0000-4000-8000-000000000001'));
  expect(alertText).toContain('log in');
  await expect(page.locator('#frFoodOrderDetailOverlay.open')).toHaveCount(0);
});
