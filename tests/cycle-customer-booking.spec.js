import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('fr_onboarding_completed_v2', '1')); });

test('Home Cycle Delivery card opens the dedicated customer booking modal', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#frFeatureLaunchCards .fr-feature-launch-card')
    .filter({ hasText: 'Cycle Delivery' }).first();
  await expect(card).toBeVisible({ timeout: 15000 });
  await card.click();

  const modal = page.locator('#frCycleCustomerModal');
  await expect(modal).toHaveClass(/open/);
  await expect(modal).toContainText('FRIEND RIDE');
  await expect(modal).toContainText('Choose Delivery Service');
  for (const id of [
    '#frCycleCustomerName',
    '#frCycleCustomerPhone',
    '#frCyclePickup',
    '#frCycleDrop',
    '#frCycleItem',
    '#frCycleReceiver',
    '#frCycleReceiverPhone'
  ]) {
    await expect(modal.locator(id)).toBeVisible();
  }
  await expect(modal.locator('.footer button')).toContainText('Review & Submit Booking');
  await modal.locator('.head button').click();
  await expect(modal).not.toHaveClass(/open/);
});
