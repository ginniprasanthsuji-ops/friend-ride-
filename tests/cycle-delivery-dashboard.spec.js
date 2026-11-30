import { test, expect } from '@playwright/test';

test('Cycle Delivery professional dashboard shows metrics and tabs', async ({ page }) => {
  await page.goto('/dashboards/cycle-delivery.html');
  await expect(page.getByRole('heading', { name: /Cycle Delivery Workspace/ })).toBeVisible();
  for (const metric of ['Incoming Requests','Active Deliveries','Completed Today',"Today's Earnings"]) {
    await expect(page.locator('.metric').filter({ hasText: metric })).toBeVisible();
  }
  await expect(page.getByRole('tab', { name: /Incoming Requests/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /My Deliveries/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Proof of Delivery/ })).toBeVisible();
});

test('Cycle Delivery accept request and advance demo lifecycle', async ({ page }) => {
  await page.goto('/dashboards/cycle-delivery.html');
  await page.getByRole('button', { name: 'Accept Request' }).first().click();
  await expect(page.getByRole('tab', { name: /My Deliveries/ })).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#deliveryStatus')).toHaveText('Accepted');
  await page.getByRole('button', { name: 'Confirm Pickup' }).click();
  await expect(page.locator('#deliveryStatus')).toHaveText('Picked Up');
  await page.getByRole('button', { name: 'Start Route' }).click();
  await expect(page.locator('#deliveryStatus')).toHaveText('On the Way');
  await page.getByRole('button', { name: 'Mark Delivered' }).click();
  await expect(page.locator('#deliveryStatus')).toHaveText('Delivered');
});

test('Cycle Delivery proof validation and local-only success', async ({ page }) => {
  await page.goto('/dashboards/cycle-delivery.html');
  await page.getByRole('tab', { name: /Proof of Delivery/ }).click();
  await page.getByRole('button', { name: 'Submit Delivery Proof' }).click();
  await expect(page.locator('#proofStatus')).toContainText('valid 6-digit demo OTP');
  await page.locator('#proofPhoto').fill('demo-photo-001');
  await page.locator('#recipientName').fill('Demo Recipient');
  await page.locator('#deliveryOtp').fill('123456');
  await page.getByRole('button', { name: 'Submit Delivery Proof' }).click();
  await expect(page.locator('#proofStatus')).toContainText('submitted locally');
});


test('Cycle Delivery tracking preview clearly labels demo route and animation', async ({ page }) => {
  await page.goto('/dashboards/cycle-delivery.html');
  await page.getByRole('button', { name: /Accept Request/ }).first().click();
  const tracking = page.locator('#deliveryTrackingDemo');
  await expect(tracking).toBeVisible();
  await expect(tracking).toContainText('not GPS/live tracking');
  await expect(tracking).toContainText('ETA: 12 min · demo estimate');
  await expect(tracking.locator('.fr-route-vehicle[data-vehicle="cycle"]')).toBeVisible();
});


test('shared route vehicle animation respects reduced-motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboards/cycle-delivery.html');
  await page.getByRole('button', { name: /Accept Request/ }).first().click();
  const vehicle = page.locator('.fr-route-vehicle[data-vehicle="cycle"]');
  await expect(vehicle).toBeVisible();
  const animation = await vehicle.evaluate(el => getComputedStyle(el).animationName);
  expect(animation).toBe('none');
});
