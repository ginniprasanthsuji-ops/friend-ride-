import { test, expect } from '@playwright/test';

test('Vidyalaya enquiry requires a reachable phone and does not require email', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('script[src="./vidyalaya-enhancements.js"]')).toHaveCount(1);
  await page.evaluate(() => window.frOpenVidyalayaEnquiry());
  const modal = page.locator('#frVidyalayaLeadModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('input[name="contactPhone"]')).toHaveAttribute('required', '');
  await expect(modal.locator('input[name="contactPhone"]')).toHaveAttribute('pattern', '[6-9][0-9]{9}');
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
  await expect(modal.locator('[name="contactPhone"]')).not.toBeValid();
  await expect(modal.locator('#frVLeadStatus')).toBeEmpty();
});

test('Vidyalaya opens with the shared Supabase client and role login screen', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.frUnifiedSb?.auth && window.sb === window.frUnifiedSb);
  await page.evaluate(() => window.frOpenVidyalaya());
  await expect(page.locator('#frVSchoolOverlay')).toHaveClass(/open/);
  await expect(page.locator('#frVSchoolContent')).toContainText('Select your role');
  await expect(page.locator('#frVSchoolContent')).toContainText('Student');
  await expect(page.locator('#frVSchoolContent')).toContainText('Teacher');
  await expect(page.locator('#frVSchoolContent')).toContainText('Parent');
  await expect(page.locator('#frVSchoolContent')).toContainText('Admin');
  await expect(page.locator('#frVSchoolContent')).not.toContainText('Secure connection unavailable');
});
