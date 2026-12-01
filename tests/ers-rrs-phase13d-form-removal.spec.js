import { test, expect } from '@playwright/test';

test('Phase 13D duplicate cash booking form is removed while FRIEND RIDE Station remains', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('ERS / RRS Cash Booking (Phase 13D)', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Direct database booking', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Create Cash Booking', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Assign Driver', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Confirm Cash Received', { exact: false })).toHaveCount(0);

  const station = page.getByText('FRIEND RIDE Station', { exact: false });
  await expect(station).toBeVisible();
  await expect(page.getByText('ERS Registered Drivers', { exact: false })).toBeVisible();
  await expect(page.getByText('RRS Guest Bike Drivers', { exact: false })).toBeVisible();
  await expect(page.getByText('LIVE RIDES', { exact: false })).toBeVisible();
  await expect(page.getByText('POST MY RIDE', { exact: false })).toBeVisible();
  await expect(page.getByText('MY BOOKINGS', { exact: false })).toBeVisible();
});
