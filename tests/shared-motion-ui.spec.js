import { test, expect } from '@playwright/test';

test('shared modern light motion design and animated poster are present', async ({ page }) => {
 await page.goto('/dashboards/customer.html');
 const poster=page.locator('.fr-motion-poster');
 await expect(poster).toBeVisible();
 await expect(page.locator('#frPosterTitle')).toContainText(/One App|Vidyalaya|Offers/);
 await expect(page.locator('#frPosterEmoji')).toBeVisible();
 await expect(page.locator('.fr-poster-dot')).toHaveCount(3);
 const css=await page.locator('body').evaluate(el=>getComputedStyle(el).fontFamily);
 expect(css).toMatch(/Inter|Manrope|system-ui/);
});

test('reduced motion preference disables auto rotating poster', async ({ page }) => {
 await page.emulateMedia({ reducedMotion:'reduce' });
 await page.goto('/dashboards/customer.html');
 const title=page.locator('#frPosterTitle');
 const first=await title.textContent();
 await page.waitForTimeout(7000);
 await expect(title).toHaveText(first);
});
