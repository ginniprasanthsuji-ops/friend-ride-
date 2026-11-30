const { test, expect } = require('@playwright/test');

test.describe('Ride Booking address autocomplete regression', () => {
  test('Pickup and Drop suggestions appear, selection fills address and coordinates', async ({ page }) => {
    await page.route('https://photon.komoot.io/api/**', async route => {
      const q = new URL(route.request().url()).searchParams.get('q') || '';
      const name = q.toLowerCase().includes('drop') ? 'Drop Test Area' : 'Pickup Test Area';
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
        features:[{geometry:{coordinates:[83.2185,17.6868]},properties:{name,city:'Test City',state:'Andhra Pradesh',country:'India'}}]
      })});
    });
    await page.goto('/');
    await page.locator('#ride').evaluate(el=>el.classList.add('active'));
    const pickup=page.locator('#pickup');
    await pickup.fill('pickup test');
    await expect(page.locator('#pickupSuggestions .fr-address-suggestion')).toBeVisible();
    await page.locator('#pickupSuggestions button').first().click();
    await expect(pickup).toContainText('Pickup Test Area');
    const pickupCoords=await page.evaluate(()=>window.pickupCoords);
    expect(pickupCoords).toBeTruthy();
    expect(Number(pickupCoords.lat)).toBeCloseTo(17.6868,4);
    expect(Number(pickupCoords.lon)).toBeCloseTo(83.2185,4);

    const drop=page.locator('#drop');
    await drop.fill('drop test');
    await expect(page.locator('#dropSuggestions .fr-address-suggestion')).toBeVisible();
    await page.locator('#dropSuggestions button').first().click();
    await expect(drop).toContainText('Drop Test Area');
    const dropCoords=await page.evaluate(()=>window.dropCoords);
    expect(dropCoords).toBeTruthy();
    expect(Number(dropCoords.lat)).toBeCloseTo(17.6868,4);
    expect(Number(dropCoords.lon)).toBeCloseTo(83.2185,4);
  });
});
