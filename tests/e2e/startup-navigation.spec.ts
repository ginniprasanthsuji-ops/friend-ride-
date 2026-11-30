import { test, expect } from '@playwright/test';

test('startup: app renders dashboard selection and no uncaught page errors', async ({ page }) => {
  const uncaught: string[] = [];
  page.on('pageerror', error => uncaught.push(error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();
  await expect(page.getByText(/customer/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/driver/i).first()).toBeVisible();
  await expect(page.getByText(/partner/i).first()).toBeVisible();
  await expect(page.getByText(/admin/i).first()).toBeVisible();
  expect(uncaught, 'uncaught JavaScript errors').toEqual([]);
});

for (const dashboard of ['Customer', 'Driver', 'Partner', 'Admin']) {
  test(`dashboard navigation: ${dashboard} Continue responds`, async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const dashboardText = page.getByText(new RegExp(dashboard, 'i')).first();
    await expect(dashboardText).toBeVisible({ timeout: 20_000 });
    const continueButton = page.getByRole('button', { name: /continue/i }).first();
    await expect(continueButton).toBeVisible();
    const beforeUrl = page.url();
    await continueButton.click();
    await page.waitForTimeout(2_000);
    const afterUrl = page.url();
    const bodyText = await page.locator('body').innerText();
    // A click must produce an observable response: navigation, changed visible state,
    // or explicit loading/error feedback. The current incident is expected to fail this check.
    const changed = afterUrl !== beforeUrl || !/customer\s*driver\s*partner\s*admin/i.test(bodyText.replace(/\s+/g, ' '));
    expect(changed, `${dashboard} Continue produced no observable response`).toBeTruthy();
  });
}
