import { test, expect } from '@playwright/test';

test('main Partner Dashboard exposes Cycle Delivery dashboard launch link', async ({ page }) => {
  await page.goto('/');
  const partner = page.locator('#partnerDashboard');
  await partner.evaluate(el => el.classList.add('active'));
  const launch = partner.getByRole('button', { name: /Cycle Delivery Dashboard/ });
  await expect(launch).toBeVisible();
  const popupPromise = page.waitForEvent('popup');
  await launch.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/dashboards\/cycle-delivery\.html/);
  await expect(popup.getByRole('heading', { name: /Cycle Delivery Workspace/ })).toBeVisible();
});
