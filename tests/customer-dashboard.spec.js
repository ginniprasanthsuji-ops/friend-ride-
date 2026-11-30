import { test, expect } from '@playwright/test';

test('Customer dashboard professional workspace renders quick-service hub and tabs', async ({ page }) => {
  await page.goto('/dashboards/customer.html');
  await expect(page.getByRole('heading', { name: 'Hi, Customer' })).toBeVisible();
  for (const service of ['Ride','Food','Grocery','Parcel','Cycle Delivery','Task Service','Vidyalaya','More']) {
    await expect(page.getByText(service, { exact: true }).first()).toBeVisible();
  }
  await expect(page.getByRole('tab', { name: 'Book a Service' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'My Orders' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Wallet' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Profile' })).toBeVisible();
});

test('Customer workspace tabs switch without backend writes', async ({ page }) => {
  await page.goto('/dashboards/customer.html');
  await page.getByRole('tab', { name: 'My Orders' }).click();
  await expect(page.getByText('No recent demo orders')).toBeVisible();
  await page.getByRole('tab', { name: 'Wallet' }).click();
  await expect(page.getByRole('heading', { name: 'FRIEND RIDE Wallet' })).toBeVisible();
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByText('Profile details, saved addresses')).toBeVisible();
  await page.getByRole('tab', { name: 'Book a Service' }).click();
  await page.getByRole('button', { name: 'Ride', exact: true }).click();
  await expect(page.locator('#customerDemoStatus')).toContainText('preview action');
});
