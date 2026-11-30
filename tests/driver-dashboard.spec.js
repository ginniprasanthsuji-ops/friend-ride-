import { test, expect } from '@playwright/test';

test('Driver Pro dashboard responsive prototype renders sections and return link', async ({ page }) => {
  await page.goto('/dashboards/driver.html');
  await expect(page.getByRole('heading', { name:/Driver Partner Workspace/ })).toBeVisible();
  for (const tab of ['Ride Requests','Engage Ride','Vehicle & Documents','Safety']) await expect(page.getByRole('tab', { name:tab })).toBeVisible();
  await expect(page.getByRole('link', { name:/Return to App/ })).toBeVisible();
});

test('Driver request demo accept and decline actions work locally', async ({ page }) => {
  await page.goto('/dashboards/driver.html');
  await page.getByRole('button', { name:'Accept' }).first().click();
  await expect(page.getByRole('button', { name:/Accepted \(Demo\)/ })).toBeDisabled();
  await page.getByRole('button', { name:'Decline' }).first().click();
  await expect(page.locator('[data-request="DR-5202"]')).toHaveCount(0);
});

test('Engage Ride route preview validates and previews without publishing', async ({ page }) => {
  await page.goto('/dashboards/driver.html');
  await page.getByRole('tab', { name:'Engage Ride' }).click();
  await page.getByRole('button', { name:'Preview Route' }).click();
  await expect(page.locator('#engagePreviewResult')).toContainText('Enter From, To and departure time');
  await page.locator('#engageFrom').fill('Tekkali');
  await page.locator('#engageTo').fill('Srikakulam');
  await page.locator('#engageDeparture').fill('2026-12-02T08:00');
  await page.getByRole('button', { name:'Preview Route' }).click();
  await expect(page.locator('#engagePreviewResult')).toContainText('Tekkali → Srikakulam');
  await expect(page.locator('#engagePreviewResult')).toContainText('Not published');
});

test('main Driver dashboard has launch tile for Driver Pro preview', async ({ page }) => {
  await page.goto('/');
  const driver=page.locator('#driverDashboard');
  await driver.evaluate(el=>el.classList.add('active'));
  const launch=driver.getByRole('button',{name:/Open Driver Pro Dashboard/});
  await expect(launch).toBeVisible();
  const popupPromise=page.waitForEvent('popup');
  await launch.click();
  const popup=await popupPromise;
  await expect(popup).toHaveURL(/dashboards\/driver\.html/);
  await expect(popup.getByRole('heading',{name:/Driver Partner Workspace/})).toBeVisible();
});
