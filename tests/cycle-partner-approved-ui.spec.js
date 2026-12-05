import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fr_onboarding_completed_v2', '1'));
});

const tinyPng = {
  name: 'test.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
};

test('Cycle partner registration wizard requires profile, Aadhaar and cycle photo, then prepares draft', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Join as Cycle Delivery Partner');

  await modal.locator('#frCPName').fill('Test Cycle Partner');
  await modal.locator('#frCPPhone').fill('9876543210');
  await modal.locator('#frCPAddress').fill('Test address');
  await modal.locator('#frCPCity').fill('Tekkali');
  await modal.locator('#frCPProfile').setInputFiles(tinyPng);
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Aadhaar Verification');

  await expect(modal.locator('#frCPAadhaar')).toHaveAttribute('type', 'password');
  await modal.locator('#frCPAadhaar').fill('123456789012');
  await modal.locator('#frCPFront').setInputFiles(tinyPng);
  await modal.locator('#frCPBack').setInputFiles(tinyPng);
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Cycle & Work Details');

  await modal.locator('#frCPCycleType').selectOption('Pedal Cycle');
  await modal.locator('#frCPRadius').selectOption('0–5 km');
  await modal.locator('input[name="frCPAvail"][value="Full Time"]').check();
  await modal.locator('#frCPCyclePhoto').setInputFiles(tinyPng);
  await modal.locator('#frCPArea').fill('Tekkali');
  await modal.getByRole('button', { name: /Next/ }).click();
  await expect(modal).toContainText('Review & Submit');
  await modal.locator('#frCPConsent').check();
  await modal.getByRole('button', { name: /Submit Application/ }).click();
  await expect(modal).toContainText('Please sign in with your existing Cycle Delivery Partner login first.');
  const savedDraft = await page.evaluate(() => localStorage.getItem('fr_cycle_partner_draft_v1') || '');
  expect(savedDraft).not.toContain('123456789012');
  expect(savedDraft).not.toContain('Aadhaar');
});

test('Cycle Partner Dashboard preview has approved modules and no fake data', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frCyclePartnerDashboardPreview').getByRole('button', { name: /Open Dashboard Preview/ }).click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toContainText('Cycle Delivery Partner Dashboard');
  await expect(modal).toContainText('Demo / Pending backend activation');
  for (const moduleName of ['Available Orders', 'My Deliveries', 'My Earnings', 'Customer Chat', 'My Schedule', 'Help & Support']) {
    await expect(modal).toContainText(moduleName);
  }
  await expect(modal).toContainText('Live orders, customer chat');
  await modal.locator('#frCPDemoOnlineToggle').click();
  await expect(modal.locator('#frCPDemoOnlineToggle')).toContainText('Online — Tap to Go Offline');
  await expect(modal).toContainText('Demo availability is now Online');
  await modal.locator('#frCPDemoOnlineToggle').click();
  await expect(modal.locator('#frCPDemoOnlineToggle')).toContainText('Go Online (demo only)');
  await expect(modal).toContainText('Demo availability is now Offline');
  await modal.getByRole('button', { name: /Customer Chat/ }).click();
  await expect(modal).toContainText('Live records, order acceptance');
});


test('Cycle Partner approved operational workflow preview covers order acceptance, chat and delivery status', async ({ page }) => {
  await page.goto('/');
  await page.locator('#frCyclePartnerDashboardPreview').getByRole('button', { name: /Open Dashboard Preview/ }).click();
  const modal = page.locator('#frCyclePartnerModal');
  await modal.getByRole('button', { name: /Available Orders/ }).click();
  await expect(modal).toContainText('Available Orders (sample)');
  await expect(modal).toContainText('Demo data only');
  await modal.getByRole('button', { name: /Accept \(demo\)/ }).first().click();
  await expect(modal).toContainText('Order Details — #CD2456');
  await expect(modal).toContainText('Accepted in demo only');
  await modal.getByRole('button', { name: /My Deliveries \(demo\)/ }).click();
  await expect(modal).toContainText('#CD2456');
  await expect(modal).toContainText('Status: Accepted');
  await modal.getByRole('button', { name: /Open Delivery \(demo\)/ }).first().click();
  await expect(modal).toContainText('Order Details — #CD2456');
  await modal.getByRole('button', { name: /Mark Delivered/ }).click();
  await expect(modal).toContainText('requires the next step');
  await expect(modal).toContainText('Status: Accepted');
  await modal.getByRole('button', { name: /Mark Pickup Completed/ }).click();
  await expect(modal).toContainText('Pickup Completed');
  await modal.getByRole('button', { name: /Start On the Way/ }).click();
  await expect(modal).toContainText('On the Way');
  await modal.getByRole('button', { name: /My Deliveries \(demo\)/ }).click();
  await expect(modal).toContainText('Status: On the Way');
  await modal.getByRole('button', { name: /Open Delivery \(demo\)/ }).first().click();
  await modal.getByRole('button', { name: /Customer Chat/ }).click();
  await expect(modal).toContainText('Customer Chat (sample)');
  await modal.locator('#frCPChatInput').fill('Pickup confirmed');
  await modal.getByRole('button', { name: /Send \(demo only\)/ }).click();
  await expect(modal).toContainText('Demo message locally previewed');
  await modal.getByRole('button', { name: /My Earnings/ }).click();
  await expect(modal).toContainText('Sample figures only');
});


test('Cycle Partner UI matches mobile purple registration and dashboard design contract', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frCyclePartnerImageMatchUI')).toHaveCount(1);
  const css = await page.locator('#frCyclePartnerImageMatchUI').textContent();
  expect(css).toContain('safe-area-inset-bottom');
  expect(css).toContain('linear-gradient');
  expect(css).toContain('fr-cp-progress');
  expect(css).toContain('fr-cp-dashboard-hero');
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('.fr-cp-progress')).toBeVisible();
  await expect(modal.locator('.fr-cp-nav button.primary')).toBeVisible();
});


test('Cycle Delivery customer booking UI follows service, addresses, item, receiver, partner and schedule flow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Cycle Delivery/i }).first().click();
  const modal = page.locator('#frCycleCustomerModal');
  await expect(modal).toBeVisible();
  for (const field of ['frCyclePickup','frCycleDrop','frCycleItem','frCycleReceiver','frCycleReceiverPhone','frCycleCustomerConsent']) {
    await expect(modal.locator('#'+field)).toBeVisible();
  }
  await modal.locator('#frCyclePickup').fill('Tekkali Bus Stand');
  await modal.locator('#frCycleDrop').fill('Main Market, Tekkali');
  await modal.locator('#frCycleItem').fill('Grocery bag');
  await modal.locator('#frCycleReceiver').fill('Test Receiver');
  await modal.locator('#frCycleReceiverPhone').fill('9876543210');
  await modal.locator('#frCycleCustomerConsent').check();
  await modal.getByRole('button', { name: /Review & Prepare Booking/i }).click();
  await expect(modal.locator('#frCycleCustomerStatus')).toContainText('Please complete required fields');
  const draft = await page.evaluate(() => localStorage.getItem('fr_cycle_delivery_booking_draft_v1') || '');
  expect(draft).toContain('Tekkali Bus Stand');
  expect(draft).toContain('Grocery bag');
});


test('Cycle Partner registration address auto-detect fills Address only and Aadhaar guides are visible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      getCurrentPosition(success) { success({ coords: { latitude: 18.3, longitude: 83.9 } }); }
    }});
  });
  await page.route('https://nominatim.openstreetmap.org/reverse?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ address: { road: 'Test Road', village: 'Test Village', county: 'Test District' }, display_name: 'Test Road, Test Village, Test District' })
  }));
  await page.goto('/');
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal.locator('#frCPEmail')).toBeVisible();
  await expect(modal.getByRole('button', { name: /Auto Detect Address/i })).toBeVisible();
  await modal.getByRole('button', { name: /Auto Detect Address/i }).click();
  await expect(modal.locator('#frCPAddress')).toHaveValue(/Test Road.*Test Village/);
  await expect(modal.locator('#frCPCity')).toHaveValue('');
  await expect(modal.locator('#frCPAddressStatus')).toContainText(/Address detected/i);
  // Step 1 has required fields; satisfy them before advancing to Aadhaar step.
  await modal.locator('#frCPName').fill('Test Cycle Partner');
  await modal.locator('#frCPPhone').fill('9876543210');
  await modal.locator('#frCPCity').fill('Test District');
  await modal.locator('#frCPProfile').setInputFiles(tinyPng);
  await modal.getByRole('button', { name: /Next/i }).click();
  await expect(modal).toContainText('Identify your Aadhaar card');
  await expect(modal).toContainText('Aadhaar Back Side');
  await expect(modal.locator('#frCPFront')).toBeVisible();
  await expect(modal.locator('#frCPBack')).toBeVisible();
});


test('Cycle Partner address detection handles denied location with manual address fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      getCurrentPosition(_success, error) { error({ code: 1 }); }
    }});
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await modal.getByRole('button', { name: /Auto Detect Address/i }).click();
  await expect(modal.locator('#frCPAddressStatus')).toContainText(/permission denied/i);
  await modal.locator('#frCPAddress').fill('Manually entered address, Tekkali');
  await modal.locator('#frCPCity').fill('Srikakulam');
  await expect(modal.locator('#frCPAddress')).toHaveValue('Manually entered address, Tekkali');
  await expect(modal.locator('#frCPCity')).toHaveValue('Srikakulam');
});


test('Cycle Partner corrective mobile UI override is present and mobile modal remains scrollable', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#frCyclePartnerMobileCorrectiveUI')).toHaveCount(1);
  const css = await page.locator('#frCyclePartnerMobileCorrectiveUI').textContent();
  for (const rule of ['overflow-y:auto','min-height:100dvh','fr-cp-location-detect','fr-cp-aadhaar-guide','safe-area-inset-bottom','linear-gradient']) expect(css).toContain(rule);
  await page.getByRole('button', { name: /Cycle Delivery Partner/i }).first().click();
  const modal = page.locator('#frCyclePartnerModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('#frCPCycleType')).toHaveCount(0); // Cycle fields appear on step 3, not the initial basic-info screen.
  await expect(modal.locator('.fr-cp-nav button.primary')).toBeVisible();
});
