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
  
  test('Driver registration requires KYC uploads and valid identity/vehicle/UPI fields', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("frRegistrationFile('regDriverPhoto'");
    expect(source).toContain("frRegistrationFile('regDriverLicense'");
    expect(source).toContain("frRegistrationFile('regDriverAadhaar'");
    expect(source).toContain("frRegistrationFile('regDriverRC'");
    expect(source).toContain("if(!/^\\\\d{12}$/.test(frDigits('regAadhaarNumber')))");
    expect(source).toContain("if(!driverUpi&&!driverQr)");
    expect(source).toContain("Complete driver verification and vehicle details.");
  });

  test('Partner registration requires photo, business GPS and PhonePe validation', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("frRegistrationFile('regPartnerPhoto'");
    expect(source).toContain('regBusinessLatitude');
    expect(source).toContain('regBusinessLongitude');
    expect(source).toContain('regBusinessAddress');
    expect(source).toContain('regPhonePe');
    expect(source).toContain("if(!/^[6-9]\\\\d{9}$/.test(frDigits('regPhonePe')))");
  });

  test('self-registration is blocked for Admin and Terms acceptance is mandatory', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("if(selectedRole==='admin')throw Error(\"Admin self-registration is not allowed.\")");
    expect(source).toContain("if(!$('terms')?.checked)throw Error(\"Please read the Terms and Privacy Policy.\")");
  });
});
