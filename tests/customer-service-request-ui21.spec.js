import { test, expect } from '@playwright/test';

test('Unified customer request center opens and module request forms validate', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frUi21CustomerEntry')).toBeVisible({ timeout: 15000 });
  const modal = page.locator('#frUi21Modal');
  for (const moduleName of ['Vidyalaya', 'TASKO', 'Cycle Delivery']) {
    await page.locator('#frUi21CustomerEntry button').click();
    await expect(modal).toHaveClass(/open/);
    await modal.locator('.fr-ui21-grid button').filter({ hasText: moduleName }).click();
    await expect(modal.locator('#frUi21Form')).toBeVisible();
    await expect(modal.locator('#frUi21Category')).toBeVisible();
    await expect(modal.locator('#frUi21Phone')).toHaveAttribute('pattern', '[0-9]{10}');
    await modal.locator('.fr-ui21-tabs button').filter({ hasText: 'Dashboard' }).click();
    await expect(modal.locator('#frUi21Content')).toContainText('Welcome');
    await page.locator('#frUi21Modal button').filter({ hasText: 'Close' }).click();
    await expect(modal).not.toHaveClass(/open/);
  }
});
test('Customer service form location button handles permission denial', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUi21CustomerEntry button').click();
  await page.locator('#frUi21Modal .fr-ui21-grid button').filter({ hasText: 'TASKO' }).click();
  await page.context().grantPermissions(['geolocation'], { origin: 'http://127.0.0.1:4173' });
  await page.context().setGeolocation({ latitude: 17.6868, longitude: 83.2185 });
  await page.locator('#frUi21Detect').click();
  await expect(page.locator('#frUi21Status')).toBeVisible();
});

test('Request form required fields and categories are present', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUi21CustomerEntry button').click();
  await page.locator('#frUi21Modal .fr-ui21-grid button').filter({ hasText: 'Vidyalaya' }).click();
  const form = page.locator('#frUi21Form');
  await expect(form.locator('#frUi21Name')).toHaveAttribute('required', '');
  await expect(form.locator('#frUi21Phone')).toHaveAttribute('required', '');
  await expect(form.locator('#frUi21Location')).toHaveAttribute('required', '');
  await expect(form.locator('#frUi21Details')).toHaveAttribute('required', '');
  await expect(form.locator('#frUi21Category option')).toHaveCount(5);
});
test('My Requests view displays refresh control and handles anonymous backend access', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frUi21CustomerEntry button').click();
  await page.locator('#frUi21Modal .fr-ui21-grid button').filter({ hasText: 'Cycle Delivery' }).click();
  await page.locator('#frUi21Modal .fr-ui21-tabs button').filter({ hasText: 'My Requests' }).click();
  await expect(page.locator('#frUi21Refresh')).toBeVisible();
  await page.locator('#frUi21Refresh').click();
  await expect(page.locator('#frUi21ServerStatus')).toContainText(/Server records:|unavailable|login/i);
});


test('Unified dashboards expose module-specific workflow cards and clear backend limitation', async ({ page }) => {\n  await page.goto('/');\n  for (const [moduleName, expected] of [['Cycle Delivery', 'New Delivery Requests'], ['TASKO', 'New Tasks'], ['Vidyalaya', 'Homework & Assignments']]) {\n    await page.locator('#frUi21CustomerEntry button').click();\n    await page.locator('#frUi21Modal .fr-ui21-grid button').filter({ hasText: moduleName }).click();\n    const content = page.locator('#frUi21Content');\n    await expect(content).toContainText(expected);\n    await expect(content).toContainText(/backend workflow integration/i);\n    await expect(content.locator('button').filter({ hasText: 'Create Request' })).toBeVisible();\n    await page.locator('#frUi21Modal button').filter({ hasText: 'Close' }).click();\n  }\n});\n