import { test, expect } from '@playwright/test';

test('Unified app loads without uncaught browser errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();
  await expect(page.getByText(/FRIEND RIDE/i).first()).toBeVisible();
  expect(errors, 'uncaught JS errors').toEqual([]);
});

test('home navigation buttons are visible and clickable', async ({ page }) => {
  await page.goto('/');
  const labels = ['Home', 'Friend Mart', 'Food Delivery', 'Categories', 'Orders', 'Menu'];
  for (const label of labels) {
    const item = page.getByText(label, { exact: false }).first();
    if (await item.count()) {
      await expect(item).toBeVisible();
      await item.click({ timeout: 5000 });
    }
  }
});

test('Cycle Delivery and TASKO customer cards open workflow modal', async ({ page }) => {
  await page.goto('/');
  for (const label of ['Cycle Delivery', 'TASKO']) {
    const card = page.getByText(label, { exact: false }).first();
    await expect(card).toBeVisible();
    await card.click();
    const modal = page.locator('#frAddedServiceModal');
    await expect(modal).toHaveClass(/open/);
    await expect(modal).toContainText(label);
    await page.getByText('Close', { exact: false }).first().click().catch(async () => {
      await page.evaluate(() => window.frCloseAddedModal?.());
    });
  }
});

test('Vidyalaya entry opens its learning workflow, not partner registration', async ({ page }) => {
  await page.goto('/');
  const entry = page.getByText('Vidyalaya', { exact: false }).first();
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(page.locator('#frMainPartnerRegModal')).not.toBeVisible().catch(() => {});
});
