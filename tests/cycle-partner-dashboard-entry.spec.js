import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fr_onboarding_completed_v2', '1'));
});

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

test('Cycle Delivery dashboard restores Supabase session and refreshes the matching partner profile', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  const start = scripts.indexOf('async function requireBackend(){');
  expect(start, 'Cycle Delivery backend session guard exists').toBeGreaterThan(-1);
  const end = scripts.indexOf('async function loadData(){', start);
  expect(end, 'Cycle Delivery loadData boundary exists').toBeGreaterThan(start);
  const guard = scripts.slice(start, end);
  expect(guard).toContain('client.auth.getSession()');
  expect(guard).toContain("client.from('profiles').select('*').eq('id',authUser.id).maybeSingle()");
  expect(guard).toContain('currentUser=authUser');
  expect(guard).toContain('currentProfile=profile');
  expect(guard).not.toContain('!currentProfile?.id');
});


test('Cycle Delivery application uses existing partner login and submits a server-side pending profile', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
  const source = scripts.join('\\n');
  expect(source).toContain("sb.auth.getSession()");
  expect(source).toContain("loginRole!=='customer'");
  expect(source).toContain("frCPUpi");
  expect(source).toContain("frCPPhonePe");
  expect(source).toContain("fr_register_driver_partner");
  expect(source).toContain("profile.partner_category||'').trim().toLowerCase()");
  expect(source).toContain("sb.rpc('fr_cycle_delivery_submit_partner_application'");
  expect(source).toContain("p_aadhaar_front_path:aadhaarFront");
  expect(source).toContain("p_aadhaar_back_path:aadhaarBack");
  expect(source).toContain("Pending admin approval");
  expect(source).not.toContain("localStorage.setItem('fr_cycle_partner_draft_v1'");
  expect(source).not.toContain("Application Draft Prepared");
});

test('Cycle Delivery application migration stores only document paths and enforces the current auth user', async ({ page }) => {
  await page.goto('/');
  const response = await page.request.get('/supabase/migrations/202612040001_fr_cycle_delivery_partner_application_link.sql');
  expect(response.ok()).toBeTruthy();
  const sql = await response.text();
  expect(sql).toContain('auth.uid()');
  expect(sql).toContain('v_profile.role');
  expect(sql).toContain("partner_category");
  expect(sql).toContain("verification_status = 'Pending'");
  expect(sql).toContain('aadhaar_front_path text');
  expect(sql).toContain('aadhaar_back_path text');
  expect(sql).not.toMatch(/aadhaar_number\\s+text/i);
  expect(sql).toContain('grant execute on function public.fr_cycle_delivery_submit_partner_application');
});
