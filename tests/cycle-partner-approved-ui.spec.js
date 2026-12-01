import { test, expect } from '@playwright/test';

const tinyPng = {
  name: 'test.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
};

test('Cycle partner registration wizard requires profile, Aadhaar and cycle photo, then prepares draft', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Join as Cycle Delivery Partner');

  await modal.locator('#frCPName').fill('Test Cycle Partner');
  await modal.locator('#frCPPhone').fill('9876543210');
  await modal.locator('#frCPAddress').fill('Test address');
  await modal.locator('#frCPCity').fill('Tekkali');
  await modal.locator('#frCPProfile').setInputFiles(tinyPng);
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Aadhaar Verification');

  await modal.locator('#frCPAadhaar').fill('123456789012');
  await modal.locator('#frCPFront').setInputFiles(tinyPng);
  await modal.locator('#frCPBack').setInputFiles(tinyPng);
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Cycle & Work Details');

  await modal.locator('#frCPCycleType').selectOption('Pedal Cycle');
  await modal.locator('#frCPRadius').selectOption('0–5 km');
  await modal.locator('input[name="frCPAvail"][value="Full Time"]').check();
  await modal.locator('#frCPCyclePhoto').setInputFiles(tinyPng);
  await modal.locator('#frCPArea').fill('Tekkali');
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Review & Submit');
  await modal.locator('#frCPConsent').check();
  await modal.getByRole('button', { name: /Submit Application/ }).click();
  await expect(modal).toContainText('Application Draft Prepared');
  await expect(modal).toContainText('server submission');
});

test('Cycle Partner Dashboard preview has approved modules and no fake data', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frCyclePartnerDashboardPreview').getByRole('button', { name: /Open Dashboard Preview/ }).click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toContainText('Cycle Delivery Partner Dashboard');
  for (const moduleName of ['Available Orders', 'My Deliveries', 'My Earnings', 'Customer Chat', 'My Schedule', 'Help & Support']) {
    await expect(modal).toContainText(moduleName);
  }
  await expect(modal).toContainText('Live orders, customer chat');
  await modal.getByRole('button', { name: /Customer Chat/ }).click();
  await expect(modal).toContainText('Live records, order acceptance');
});
