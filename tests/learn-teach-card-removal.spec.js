import { test, expect } from '@playwright/test';

test('Learn / Teach skill and financial education card is removed while other unified services remain', async ({ page }) => {
  await page.goto('/');
  const additions = page.locator('#frUnifiedAdditions');
  await expect(additions).toBeVisible();
  await expect(additions.getByText('Learn / Teach', { exact: false })).toHaveCount(0);
  await expect(additions.getByText('Skill & financial education', { exact: false })).toHaveCount(0);
  await expect(additions.locator('.fr-unified-addition-btn').filter({ hasText: 'Cycle Delivery' })).toBeVisible();
  await expect(additions.locator('.fr-unified-addition-btn').filter({ hasText: 'TASKO' })).toBeVisible();
  await expect(additions.locator('.fr-unified-addition-btn').filter({ hasText: 'Vidyalaya' })).toBeVisible();
});
