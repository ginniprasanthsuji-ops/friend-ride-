import { test, expect } from '@playwright/test';

// These tests cover service/dashboard interactions, not first-run onboarding.
// Mark onboarding complete before app scripts run so its modal cannot intercept clicks.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fr_onboarding_completed_v2', '1');
  });
});

test('Customer request form is removed and dashboard entry cards remain', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frUi21CustomerEntry')).toHaveCount(0);
  await expect(page.getByText('Open Customer Request Form')).toHaveCount(0);
  const additions = page.locator('#frFeatureLaunchCards');
  await expect(additions.locator('.fr-feature-launch-card').filter({ hasText: 'Cycle Delivery' })).toBeVisible();
  await expect(additions.locator('.fr-feature-launch-card').filter({ hasText: 'TASKO' })).toBeVisible();
  await expect(additions.locator('.fr-feature-launch-card').filter({ hasText: 'Vidyalaya' })).toBeVisible();
});

test('Homepage Cycle Delivery launcher opens the customer booking workflow, not partner dashboard', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Cycle Delivery' }).click();
  const modal = page.locator('#frCycleCustomerModal');
  await expect(modal).toHaveClass(/open/);
  await expect(modal).toBeVisible();
  await expect(modal.locator('#frCycleServiceChoices .choice')).toHaveCount(6);
  await expect(modal.locator('#frCycleCustomerName')).toBeVisible();
  await expect(modal.locator('#frCyclePickup')).toBeVisible();
  await expect(modal.locator('#frCycleDrop')).toBeVisible();
  await expect(modal).toContainText('Choose Delivery Service');
  await expect(modal).toContainText('Pickup & Delivery Locations');
  await expect(modal).toContainText('Item Details');
  await expect(modal).toContainText('Receiver Details');
  await expect(modal).toContainText('Choose Delivery Partner');
  await expect(modal).toContainText('Schedule Delivery');
  await expect(modal).not.toContainText('New Delivery Orders');
});

test('Cycle Delivery partner dashboard remains a separate module', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.frUi21Module('Cycle Delivery', 'dashboard'));
  const modal = page.locator('#frUi21Modal');
  await expect(modal).toContainText('Cycle Delivery Dashboard');
  await expect(modal).toContainText('New Delivery Orders');
  await expect(modal).toContainText('Active Deliveries');
  await expect(modal).toContainText('Completed Deliveries');
  await expect(modal).toContainText('Earnings');
  await modal.getByRole('button', { name: /New Delivery Orders/ }).click();
  await expect(modal).toContainText('Backend data and actions are not connected');
});

test('TASKO dashboard displays task workflow sections', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'TASKO' }).click();
  const modal = page.locator('#ufr21WorkflowModal');
  await expect(modal).toHaveClass(/open/);
  await expect(modal).toContainText('TASKO — Customer Task Request');
  await expect(modal.locator('#ufr21Form')).toBeVisible();
  await expect(modal.locator('#ufr21Form input[name="category"]')).toBeVisible();
});

test('Vidyalaya More Services card opens the dedicated school workspace and requires login when signed out', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Vidyalaya' }).click();
  const overlay = page.locator('#frVSchoolOverlay');
  const content = page.locator('#frVSchoolContent');
  await expect(overlay).toHaveClass(/open/);
  await expect(content).toContainText('Select your role');
  await expect(content).toContainText('Student');
  await expect(content).toContainText('Teacher');
  await expect(content).toContainText('Parent');
  await expect(content).toContainText('Admin');
  await expect(content.locator('#frVSchoolPhone')).toBeVisible();
  await expect(content.locator('#frVSchoolPassword')).toBeVisible();
  await expect(page.locator('#ufr21WorkflowModal')).not.toHaveClass(/open/);
});


test('Cycle Delivery customer booking form closes and opens again from the service card', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Cycle Delivery' });
  const modal = page.locator('#frCycleCustomerModal');
  await card.click();
  await expect(modal).toBeVisible();
  await page.locator('#frCycleCustomerModal .head button').click();
  await expect(modal).not.toHaveClass(/open/);
  await card.click();
  await expect(modal).toBeVisible();
  await expect(modal.locator('#frCycleCustomerSubmit')).toHaveCount(0);
  await expect(modal.locator('.footer button')).toContainText('Review & Prepare Booking');
});
