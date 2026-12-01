import { test, expect } from '@playwright/test';

test('Cycle Delivery approved customer workflow offers service, item, partner and schedule selections', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUnifiedAdditions .fr-unified-addition-btn').filter({ hasText: 'Cycle Delivery' }).click();
  const modal=page.locator('#ufr21WorkflowModal');
  await expect(modal).toBeVisible();
  const form=modal.locator('#ufr21CycleForm');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-service]')).toHaveCount(7);
  await form.locator('[data-service="Grocery"]').click();
  await expect(form.locator('input[name="service"]')).toHaveValue('Grocery');
  await expect(form.locator('[data-gps="pickup"]')).toContainText('Use Current Location');
  await expect(form.locator('[data-gps="drop"]')).toContainText('Use Current Location');
  await expect(form.locator('[data-partner="registered"]')).toBeVisible();
  await form.locator('[data-partner="registered"]').click();
  await expect(form.locator('#ufr21CycleMemberWrap')).toBeVisible();
  await form.locator('[data-partner="everyone"]').click();
  await expect(form.locator('#ufr21CycleMemberWrap')).toBeHidden();
  await form.locator('[data-schedule="later"]').click();
  await expect(form.locator('#ufr21CycleScheduleWrap')).toBeVisible();
  await form.locator('[data-schedule="now"]').click();
  await expect(form.locator('#ufr21CycleScheduleWrap')).toBeHidden();
  await expect(form).toContainText('local draft only');
});
