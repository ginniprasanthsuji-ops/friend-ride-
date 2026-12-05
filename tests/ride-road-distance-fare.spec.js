import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fr_onboarding_completed_v2', '1');
  });
});

test('Live road distance calculates round-trip fares for Bike, Auto and Car', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    window.setMapPoint('pickup', 17.6868, 83.2185, 'Test pickup');
    window.setMapPoint('drop', 17.72, 83.30, 'Test destination');
    document.querySelector('#pickup').value = 'Test pickup';
    document.querySelector('#drop').value = 'Test destination';
    window.frAddressSuggest = () => {};
  });

  const route = await page.evaluate(() =>
    window.frFetchRoadRoute([17.6868, 83.2185], [17.72, 83.30])
  );
  expect(route.distance).toBeGreaterThan(0);

  const cases = [
    { vehicle: 'Bike', rate: 7.5 },
    { vehicle: 'Auto', rate: 12 },
    { vehicle: 'Car', rate: 15 }
  ];
  for (const item of cases) {
    const estimate = await page.evaluate(({vehicle}) => {
      window.setRideType(vehicle);
      return window.frGetPricingEstimate('ride');
    }, {vehicle: item.vehicle});
    expect(estimate.routeKm).toBeGreaterThan(0);
    expect(estimate.bothSides).toBe(true);
    expect(estimate.vehicle).toBe(item.vehicle);
    expect(estimate.rate).toBe(item.rate);
    expect(estimate.billableKm).toBe(Math.ceil(estimate.routeKm * 2));
    expect(estimate.price).toBe(Math.ceil(estimate.billableKm * item.rate));
  }

  await page.evaluate(() => {
    document.querySelector('#pickup').value = 'Changed test pickup';
    document.querySelector('#pickup').dispatchEvent(new Event('input', { bubbles: true }));
    window.setMapPoint('pickup', 17.6868, 83.2185, 'Test pickup');
    window.setRideType('Bike');
  });
  await expect(page.locator('#frRidePricingEstimate')).toContainText('estimated minimum: ₹', { timeout: 30000 });
  await expect(page.locator('#frRidePricingEstimate')).toContainText('Both sides (outbound + return)');
  const bike = await page.evaluate(() => window.frGetPricingEstimate('ride'));
  const fare = Number(await page.locator('#fare').inputValue());
  expect(fare).toBeGreaterThanOrEqual(bike.price);
});
