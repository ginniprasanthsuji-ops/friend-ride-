import { test, expect } from '@playwright/test';

test('Vidyalaya enquiry requires a reachable phone and does not require email', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('script[src="./vidyalaya-enhancements.js"]')).toHaveCount(1);
  await page.evaluate(() => window.frOpenVidyalayaEnquiry());
  const modal = page.locator('#frVidyalayaLeadModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('input[name="contactPhone"]')).toHaveAttribute('required', '');
  await expect(modal.locator('input[name="contactPhone"]')).toHaveAttribute('pattern', '[+]?[0-9]{10,13}');
  await expect(modal.locator('input[type="email"]')).toHaveCount(0);
  await expect(modal).toContainText('School Partner Registration');
  await expect(modal).toContainText('Admission Enquiry');
  await expect(modal).toContainText('Homework Support');
  await expect(modal).toContainText('Teacher / Tutor Registration');
});

test('Vidyalaya shortcuts include the role dashboard and lead intake', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.drawer [data-fr-vidyalaya-dashboard]')).toHaveCount(1);
  await expect(page.locator('.drawer [data-fr-vidyalaya-leads]')).toHaveCount(1);
  await expect(page.locator('.drawer [data-fr-vidyalaya-admin]')).toHaveCount(1);
});

test('Vidyalaya enquiry rejects malformed mobile numbers before network submission', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.frOpenVidyalayaEnquiry());
  const modal = page.locator('#frVidyalayaLeadModal');
  await modal.locator('[name="requestCategory"]').selectOption({ label: 'School Partner Registration' });
  await modal.locator('[name="contactName"]').fill('Test Partner');
  await modal.locator('[name="contactPhone"]').fill('12345');
  await modal.locator('button[type="submit"]').click();
  await expect(modal.locator('#frVLeadStatus')).toContainText('valid mobile number');
});
