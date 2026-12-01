import { test, expect } from '@playwright/test';

test('OTP login auto-detects authenticated account role regardless of role picker', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const start = scripts.indexOf('async function acceptSession(');
  expect(start).toBeGreaterThan(-1);
  const body = scripts.slice(start, scripts.indexOf('\n}', start) + 2);
  expect(body).toContain("sb.from('admin_users').select('user_id').eq('user_id',authUser.id).maybeSingle()");
  expect(body).toContain("if(adminCheck.data){\n    role='admin';\n    selectedRole='admin';");
  expect(body).toContain('OTP-authenticated profile role is authoritative for every non-admin account');
  expect(body).toContain('selectedRole=role;');
  expect(body).not.toContain('selectedRole!==role');
  expect(body).not.toContain('Please select '+"'"+'selectedRole');
});
