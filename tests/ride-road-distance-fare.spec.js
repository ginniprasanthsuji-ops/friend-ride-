import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fr_onboarding_completed_v2', '1');
  });
});

test('Ride estimate uses a live road route and automatically fills round-trip minimum fare', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    // Fixed test coordinates keep the test independent of device GPS and address geocoding.
    window.setMapPoint('pickup', 17.6868, 83.2185, 'Test pickup');
    window.setMapPoint('drop', 17.72, 83.30, 'Test destination');
    document.querySelector('#pickup').value = 'Test pickup';
    document.querySelector('#drop').value = 'Test destination';
    // Avoid unrelated autocomplete network calls; the road-routing request remains real.
    window.frAddressSuggest = () => {};
  });

  const route = await page.evaluate(() =>
    window.frFetchRoadRoute([17.6868, 83.2185], [17.72, 83.30])
  );
  expect(route.distance).toBeGreaterThan(0);

  const estimate = await page.evaluate(() => window.frGetPricingEstimate('ride'));
  expect(estimate.routeKm).toBeGreaterThan(0);
  expect(estimate.bothSides).toBe(true);
  expect(estimate.billableKm).toBeCloseTo(estimate.routeKm * 2, 8);
  expect(estimate.price).toBe(Math.ceil(estimate.routeKm * 2 * 12));

  await page.evaluate(() => {
    const pickup = document.querySelector('#pickup');
    pickup.value = 'Changed test pickup';
    pickup.dispatchEvent(new Event('input', { bubbles: true }));
    window.setMapPoint('pickup', 17.6868, 83.2185, 'Test pickup');
  });

  await expect(page.locator('#frRidePricingEstimate')).toContainText('estimated minimum: ₹', { timeout: 30000 });
  await expect(page.locator('#frRidePricingEstimate')).toContainText('Both sides (outbound + return)');
  const fare = Number(await page.locator('#fare').inputValue());
  expect(fare).toBeGreaterThanOrEqual(estimate.price);
});
