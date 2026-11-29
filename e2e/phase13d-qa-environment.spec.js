const { test, expect } = require('@playwright/test');

test.describe('Phase 13D QA environment guard', () => {
  test('blocks non-QA Supabase URL before confirmation/client setup', async ({ page }) => {
    let confirmCalled = false;
    await page.addInitScript(() => {
      window.confirm = () => { window.__qaConfirmCalled = true; return true; };
    });
    await page.goto('/qa/phase13d-ers-rrs-cash-booking.html');
    await expect(page.getByRole('heading', { name: /Phase 13D.*ERS.*RRS QA/i })).toBeVisible();
    await page.locator('#url').fill('https://example.supabase.co');
    await page.locator('#key').fill('synthetic-test-key-not-valid');
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.locator('#msg')).toContainText(/Blocked: only the dedicated FRIEND RIDE QA Supabase project is allowed/i);
    confirmCalled = await page.evaluate(() => Boolean(window.__qaConfirmCalled));
    expect(confirmCalled, 'invalid project URL must be blocked before confirmation').toBe(false);
  });

  test('rejects non-HTTPS and URL query/path variations for the QA project', async ({ page }) => {
    await page.goto('/qa/phase13d-ers-rrs-cash-booking.html');
    await page.locator('#key').fill('synthetic-test-key-not-valid');
    for (const url of [
      'http://pqsangtvietawkfgpgfu.supabase.co',
      'https://pqsangtvietawkfgpgfu.supabase.co/path',
      'https://pqsangtvietawkfgpgfu.supabase.co/?x=1'
    ]) {
      await page.locator('#url').fill(url);
      await page.getByRole('button', { name: 'Connect' }).click();
      await expect(page.locator('#msg')).toContainText(/Blocked: only the dedicated FRIEND RIDE QA Supabase project is allowed/i);
    }
  });
});
