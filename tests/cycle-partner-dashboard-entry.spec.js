import { test, expect } from '@playwright/test';

test('Cycle Delivery customer booking stays on Home while Partner Dashboard opens only from Menu', async ({ page }) => {
  await page.goto('/');
  const services = page.locator('#frUnifiedAdditions');
  await expect(services).toBeVisible();
  await expect(services.locator('.fr-unified-addition-btn').filter({ hasText: 'Cycle Delivery' })).toBeVisible();
  await expect(page.locator('#frCyclePartnerDashboardEntry')).toHaveCount(0);
  await page.locator('.menu-open').click();
  const partnerMenuEntry = page.locator('#drawerBackdrop .menu-item').filter({ hasText: 'Cycle Delivery Partner Dashboard' });
  await expect(partnerMenuEntry).toBeVisible();
  await partnerMenuEntry.click();
  const modal = page.locator('#frUi21Modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Cycle Delivery Dashboard');
  await expect(modal).toContainText('Backend activation pending');
  await expect(modal).toContainText('No demo orders, earnings, customer details or fake availability');
  await expect(modal.locator('.fr-cycle-partner-map')).toContainText('Live route map');
  await expect(modal.locator('.fr-cycle-partner-quick')).toBeVisible();
  for (const section of ['Overview','Available Orders','Pending Pickup','In Transit','Completed Deliveries','Live Route Map','My Earnings','My Schedule','Customer Chat','Help & Support']) {
    await expect(modal.getByRole('button', { name: new RegExp(section) }).first()).toBeVisible();
  }
});

test('Cycle Partner dashboard sections clearly show pending live integration without fake records', async ({ page }) => {
  await page.goto('/');
  await page.locator('.menu-open').click();
  await page.locator('#drawerBackdrop .menu-item').filter({ hasText: 'Cycle Delivery Partner Dashboard' }).click();
  const modal = page.locator('#frUi21Modal');
  await modal.getByRole('button', { name: /Available Orders/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await modal.getByRole('button', { name: /Pending Pickup/ }).last().click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Accepted orders awaiting pickup');
  await modal.getByRole('button', { name: /In Transit/ }).last().click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Collected orders and their delivery progress');
  await modal.getByRole('button', { name: /Live Route Map/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('A real pickup and delivery route will appear here');
  await modal.getByRole('button', { name: /Completed Deliveries/ }).last().click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await modal.getByRole('button', { name: /My Earnings/ }).click();
  await expect(modal.locator('#frCyclePartnerWorkspace')).toContainText('Live service connection pending');
  await expect(modal.locator('#frCyclePartnerWorkspace')).not.toContainText('₹480');
  await expect(modal.locator('#frCyclePartnerWorkspace')).not.toContainText('CD2456');
});


test('Cycle Partner dashboard announces section changes accessibly', async ({ page }) => {
  await page.goto('/');
  await page.locator('.menu-open').click();
  await page.locator('#drawerBackdrop .menu-item').filter({ hasText: 'Cycle Delivery Partner Dashboard' }).click();
  const modal = page.locator('#frUi21Modal');
  const workspace = modal.locator('#frCyclePartnerWorkspace');
  await expect(workspace).toHaveAttribute('aria-live', 'polite');
  const pendingPickup = modal.locator('[data-cycle-section="2"]').first();
  await pendingPickup.click();
  await expect(pendingPickup).toHaveAttribute('aria-pressed', 'true');
  await expect(workspace).toContainText('Accepted orders awaiting pickup');
  const transit = modal.locator('[data-cycle-section="3"]').first();
  await transit.click();
  await expect(transit).toHaveAttribute('aria-pressed', 'true');
  await expect(pendingPickup).toHaveAttribute('aria-pressed', 'false');
  await expect(workspace).toContainText('Collected orders and their delivery progress');
});

test('Cycle Partner dashboard header keeps the title readable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.locator('.menu-open').click();
  await page.locator('#drawerBackdrop .menu-item').filter({ hasText: 'Cycle Delivery Partner Dashboard' }).click();
  const header = page.locator('#frUi21Modal .fr-cycle-partner-shell .fr-ui21-head');
  const title = header.locator('h2');
  const close = header.locator(':scope > .btn');
  await expect(title).toBeVisible();
  await expect(close).toBeVisible();
  const dimensions = await page.evaluate(() => {
    const h = document.querySelector('#frUi21Modal .fr-cycle-partner-shell .fr-ui21-head');
    const t = h?.querySelector('h2');
    const b = h?.querySelector(':scope > .btn');
    return { header: h?.getBoundingClientRect().width, title: t?.getBoundingClientRect().width, close: b?.getBoundingClientRect().width };
  });
  expect(dimensions.title).toBeGreaterThan(dimensions.close);
  expect(dimensions.close).toBeLessThan(dimensions.header * 0.45);
});
