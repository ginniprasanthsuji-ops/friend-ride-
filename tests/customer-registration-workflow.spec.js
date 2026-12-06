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
  
  test('Driver approval queue and decision actions require Admin role and valid UUID', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("if(!currentUser||selectedRole!=='admin')throw Error('Admin login required.')");
    expect(source).toContain("sb.rpc('admin_list_driver_applications')");
    expect(source).toContain("sb.rpc('admin_review_driver',{p_driver_id:id,p_decision:decision})");
    expect(source).toContain("!['approved','rejected'].includes(decision)");
    expect(source).toContain("if(data!==true)throw Error('Driver status update failed.");
  });

  test('Partner approval list and decision are Admin guarded and server RPC backed', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("sb.rpc('fr_admin_list_partner_applications')");
    expect(source).toContain("sb.rpc('fr_admin_review_partner',{p_partner_id:id,p_decision:decision})");
    expect(source).toContain("!currentUser||selectedRole!=='admin'");
    expect(source).toContain("!['approved','rejected'].includes(decision)");
  });

  test('Driver approval gates online activation and partner marketplace approval state is displayed', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("$('onlineBtn').disabled=!approved");
    expect(source).toContain("Online activation requires Admin approval.");
    expect(source).toContain("partnerApproval').textContent=currentProfile.partner_approval_status||'Approval Pending'");
    expect(source).toContain('Only stores approved by Admin are shown');
  });

  test('Session routing validates profile role and Admin membership', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('body').evaluate(() => document.documentElement.innerHTML);
    expect(source).toContain("if(!['customer','driver','partner','admin'].includes(role))");
    expect(source).toContain("sb.from('admin_users').select('user_id')");
    expect(source).toContain("This mobile number is not approved for Admin access.");
    expect(source).toContain("showPage(dashboardFor(role))");
  });


  test('Marketplace store list is server-sourced from approved-store RPC with GPS/category fields', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
    const start = source.indexOf('async function loadApprovedStores()');
    expect(start, 'approved store loader exists').toBeGreaterThan(-1);
    const end = source.indexOf('function renderFriendStores()', start);
    expect(end, 'approved store loader has a boundary').toBeGreaterThan(start);
    const loader = source.slice(start, end);
    expect(loader).toContain("sb.rpc('fr_customer_list_approved_stores_geo',{p_category:null})");
    expect(loader).toContain("frApprovedStores=(data||[]).filter(p=>String(p.partner_category||'').toLowerCase()!=='medical').map(p=>");
    expect(loader).toContain('latitude:p.latitude==null?null:Number(p.latitude)');
    expect(loader).toContain('longitude:p.longitude==null?null:Number(p.longitude)');
    expect(loader).toContain('No approved stores in this category.');
  });

  test('Partner review actions require Admin, valid UUID, and approved/rejected decision', async ({ page }) => {
    await page.goto('/');
    const source = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\\n'));
    const start = source.indexOf('async function reviewPartner(id,decision)');
    expect(start, 'partner review function exists').toBeGreaterThan(-1);
    const end = source.indexOf('async function loadPartnerPaymentSettings()', start);
    expect(end, 'partner review function has a boundary').toBeGreaterThan(start);
    const review = source.slice(start, end);
    expect(review).toContain("selectedRole!=='admin'");
    expect(review).toContain("!['approved','rejected'].includes(decision)");
    expect(review).toContain("sb.rpc('fr_admin_review_partner',{p_partner_id:id,p_decision:decision})");
  });
});