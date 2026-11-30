import { test, expect } from '@playwright/test';

test('Driver Pro UI tabs and metrics', async ({ page }) => {
 await page.goto('/dashboards/driver.html');
 await expect(page.getByRole('heading',{name:/Driver Pro Workspace/})).toBeVisible();
 for(const t of ['Ride Requests','Engage Ride','Vehicle Readiness','Safety']) await expect(page.getByRole('tab',{name:t})).toBeVisible();
 await expect(page.getByRole('link',{name:/Return to App/i})).toBeVisible();
});

test('Driver request accept and vehicle checklist', async ({ page }) => {
 await page.goto('/dashboards/driver.html');
 await page.getByRole('button',{name:'Accept'}).first().click();
 await expect(page.getByRole('button',{name:/Accepted · Demo/}).first()).toBeDisabled();
 await expect(page.locator('#requests')).toHaveText('2');
 await page.getByRole('tab',{name:'Vehicle Readiness'}).click();
 await page.locator('[data-readiness]').nth(1).check();
 await expect(page.locator('#readinessProgress')).toHaveText('1 / 4 complete');
});

test('Engage Ride local validation and demo creation', async ({ page }) => {
 await page.goto('/dashboards/driver.html');
 await page.getByRole('tab',{name:'Engage Ride'}).click();
 await expect(page.locator('[data-driver-panel="engage"]')).toBeVisible();
 await expect(page.locator('#engageCreate')).toBeVisible();
 await page.locator('#engageCreate').click();
 await expect(page.locator('#engageStatus')).toContainText('Enter starting point');
 await page.locator('#engageFrom').fill('Town Center');
 await page.locator('#engageTo').fill('Bus Station');
 await page.locator('#engageTime').fill('2026-12-02T10:30');
 await page.locator('#engageCreate').click();
 await expect(page.locator('#engageList')).toContainText('Town Center → Bus Station');
 await expect(page.locator('#engageStatus')).toContainText('created locally');
});
