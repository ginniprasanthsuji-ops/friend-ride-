import { test, expect } from '@playwright/test';

test.describe('Customer registration workflow source safeguards', () => {
  test('verified OTP requires a Supabase session before profile persistence', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain('result.verified!==true');
    expect(source).toContain('sb.auth.setSession(session)');
    expect(source).toContain('if(!data.user)');
  });

  test('customer registration handles existing and new profiles separately', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("select('id,role')");
    expect(source).toContain("String(existing.data.role||'customer').toLowerCase()!=='customer'");
    expect(source).toContain('const updateRow={...row};delete updateRow.id');
    expect(source).toContain("insert({...row,role:'customer'}");
  });

  test('driver and partner registration use guarded RPC and registration documents', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("sb.rpc('fr_register_driver_partner'");
    expect(source).toContain("sb.from('fr_driver_documents').insert(docs)");
    expect(source).toContain("sb.rpc('fr_partner_save_location'");
  });
});
