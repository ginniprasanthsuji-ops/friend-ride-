import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fr_onboarding_completed_v2', '1'));
});

test('Cycle Delivery customer booking validates form and saves local booking draft', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Cycle Delivery' }).click();
  const modal=page.locator('#frCycleCustomerModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('#frCycleServiceChoices .choice')).toHaveCount(6);
  await expect(modal.locator('#frCycleServiceChoices')).not.toContainText(".map(v=>");
  await expect(modal.locator('#frCycleServiceChoices')).not.toContainText(".join(");
  await modal.locator('#frCycleCustomerName').fill('Test Customer');
  await modal.locator('#frCycleCustomerPhone').fill('9876501234');
  await modal.locator('[data-service="Parcel"]').click();
  await expect(modal.locator('[data-service="Parcel"]')).toHaveClass(/selected/);
  await modal.locator('#frCyclePickup').fill('Tekkali Bus Stand');
  await modal.locator('#frCycleDrop').fill('Main Market, Tekkali');
  await modal.locator('#frCycleItem').fill('Documents parcel');
  await modal.locator('#frCycleReceiver').fill('Test Receiver');
  await modal.locator('#frCycleReceiverPhone').fill('9876543210');
  await modal.locator('#frCycleRegistered').click();
  await expect(modal.locator('#frCycleRegistered')).toHaveClass(/selected/);
  await modal.locator('#frCycleLater').click();
  await expect(modal.locator('#frCycleScheduleDate')).toBeVisible();
  await modal.locator('#frCycleScheduleAt').fill('2026-12-10T10:00');
  await modal.locator('#frCycleCustomerConsent').check();
  await modal.getByRole('button', { name: /Review & Prepare Booking/i }).click();
  await expect(modal.locator('#frCycleCustomerStatus')).toContainText('Booking draft prepared locally');
  const saved=await page.evaluate(()=>localStorage.getItem('fr_cycle_delivery_booking_draft_v1'));
  expect(saved).toContain('Documents parcel');
  expect(saved).toContain('Tekkali Bus Stand');
  expect(saved).toContain('registered');
  expect(saved).toContain('2026-12-10T10:00');
});

test('Cycle Delivery booking blocks submission when required data is missing', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Cycle Delivery' }).click();
  const modal=page.locator('#frCycleCustomerModal');
  await modal.getByRole('button', { name: /Review & Prepare Booking/i }).click();
  await expect(modal.locator('#frCycleCustomerStatus')).toContainText(/దయచేసి అన్ని తప్పనిసరి వివరాలు|Please complete required fields/);
  expect(await page.evaluate(()=>localStorage.getItem('fr_cycle_delivery_booking_draft_v1'))).toBeNull();
});
