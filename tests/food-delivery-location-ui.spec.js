import { test, expect } from '@playwright/test';

test('Food Delivery adds Auto Detect to delivery address, never restaurant search', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const start = scripts.indexOf('function addGPSButtons()');
  expect(start, 'shared GPS button installer exists').toBeGreaterThan(-1);
  const end = scripts.indexOf('function createModal()', start);
  expect(end, 'GPS installer has a clear boundary').toBeGreaterThan(start);
  const installer = scripts.slice(start, end);

  await page.setContent(`
    <input id="restaurantSearch" type="text" placeholder="Search approved restaurant / area">
    <textarea id="foodAddress" placeholder="Saved address or enter another delivery address"></textarea>
  `);
  await page.evaluate((source) => {
    window.ufr21DetectLocation = () => {};
    const install = new Function(source + '; return addGPSButtons;')();
    install();
  }, installer);

  await expect(page.locator('#restaurantSearch + .ufr21-gps-btn')).toHaveCount(0);
  await expect(page.locator('#foodAddress + .ufr21-gps-btn')).toHaveCount(1);
});
