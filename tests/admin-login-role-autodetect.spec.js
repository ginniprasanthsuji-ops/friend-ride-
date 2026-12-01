import { test, expect } from '@playwright/test';

test('Admin membership is authoritative even when login selection defaults to customer', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const start = scripts.indexOf('async function acceptSession(');
  expect(start).toBeGreaterThan(-1);
  const body = scripts.slice(start, scripts.indexOf('\n}', start) + 2);
  expect(body).toContain("sb.from('admin_users').select('user_id').eq('user_id',authUser.id).maybeSingle()");
  expect(body).toContain("if(adminCheck.data){\n    role='admin';\n    selectedRole='admin';");
  expect(body).toContain("else if(selectedRole==='admin')");
  expect(body).toContain('Admin membership is authoritative');
  // Admin auto-detection must happen before the selected-role mismatch error.
  expect(body.indexOf('if(adminCheck.data)')).toBeLessThan(body.indexOf('selectedRole!==role'));
});
