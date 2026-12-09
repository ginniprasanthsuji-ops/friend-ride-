import { test, expect } from '@playwright/test';

test('Admin can review pending restaurant applications through the protected table policy', async ({ page }) => {
  await page.goto('/');
  const markup = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));

  expect(markup).toContain('id="restaurantApprovals"');
  expect(markup).toContain('id="restaurantApprovalList"');
  expect(markup).toContain("showPage('restaurantApprovals');loadRestaurantApprovals()");

  const start = scripts.indexOf('async function loadRestaurantApprovals()');
  const reviewStart = scripts.indexOf('async function reviewRestaurantApplication(id,decision)', start);
  const reviewEnd = scripts.indexOf('async function loadPartnerPaymentSettings()', reviewStart);
  expect(start, 'restaurant approval loader exists').toBeGreaterThan(-1);
  expect(reviewStart, 'restaurant review action exists').toBeGreaterThan(start);
  expect(reviewEnd, 'restaurant review action has a boundary').toBeGreaterThan(reviewStart);

  const loader = scripts.slice(start, reviewStart);
  const review = scripts.slice(reviewStart, reviewEnd);
  expect(loader).toContain("if(!currentUser||selectedRole!=='admin')");
  expect(loader).toContain("sb.from('fr_restaurants').select(");
  expect(loader).toContain("order('created_at',{ascending:false})");
  expect(review).toContain("if(!currentUser||selectedRole!=='admin'");
  expect(review).toContain(".update({approval_status:decision})");
  expect(review).toContain(".eq('approval_status','pending')");
  expect(review).toContain(".select('id').maybeSingle()");
});
