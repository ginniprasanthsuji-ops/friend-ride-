import { test, expect } from '@playwright/test';

test('Cycle Delivery customer booking and Partner Dashboard have separate home entry points', async ({ page }) => {
  await page.goto('/');
  const services = page.locator('#frUnifiedAdditions');
  await expect(services).toBeVisible();
  await expect(services.locator('.fr-unified-addition-btn').filter({ hasText: 'Cycle Delivery' })).toBeVisible();
  const partnerEntry = page.locator('#frCyclePartnerDashboardEntry');
  await expect(partnerEntry).toBeVisible();
  await expect(partnerEntry).toContainText('Partner orders, deliveries & earnings');
  await partnerEntry.click();
  const modal = page.locator('#frUi21Modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Cycle Delivery Dashboard');
  await expect(modal).toContainText('Backend activation pending');
  await expect(modal).toContainText('No demo orders, earnings, customer details or fake availability');
  for (const section of ['Overview','Available Orders','My Deliveries','My Earnings','My Schedule','Customer Chat','Help & Support']) {
    await expect(modal.getByRole('button', { name: new RegExp(section) })).toBeVisible();
  }
});

test('Cycle Partner dashboard sections clearly show pending live integration without fake records', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frCyclePartnerDashboardEntry').click();
  const modal = page.locator('#frUi21Modal');
  await modal.getByRole('button', { name: /Available Orders/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await modal.getByRole('button', { name: /My Deliveries/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await modal.getByRole('button', { name: /My Earnings/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await expect(modal.locator('#frCyclePartnerWorkspace')).not.toContainText('₹480');
  await expect(modal.locator('#frCyclePartnerWorkspace')).not.toContainText('CD2456');
});
