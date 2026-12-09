import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parse } from 'acorn';

async function dismissWelcome(page) {
  // Mark first-run onboarding complete in this isolated test context so its
  // splash animation cannot cover the customer workflow being exercised.
  await page.evaluate(() => {
    try { localStorage.setItem('fr_onboarding_completed_v2', '1'); } catch (_) {}
    document.querySelector('#frWelcomeFlow')?.remove();
    delete document.body.dataset.frWelcomeOpen;
  });
}

test('Every inline index script parses before service cards are wired', async () => {
  const html = readFileSync('index.html', 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const failures = [];
  for (const match of scripts) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    const id = (match[1].match(/\bid=["']([^"']+)["']/i) || [])[1] || 'anonymous inline script';
    try {
      parse(match[2], { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
    } catch (error) {
      failures.push(id + ': ' + error.message);
    }
  }
  expect(failures, failures.join('\\n')).toEqual([]);
});


test('All four More Services cards launch their intended customer screens without the not-ready alert', async ({ page }) => {
  const dialogs = [];
  const pageErrors = [];
  page.on('dialog', dialog => { dialogs.push(dialog.message()); dialog.dismiss(); });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await dismissWelcome(page);
  const launcherState = await page.evaluate(() => ({
    router: typeof window.frOpenMoreService,
    cycle: typeof window.frOpenCycleDeliveryFeature,
    task: typeof window.frOpenTaskoFeature,
    school: typeof window.frOpenVidyalayaFeature,
    emi: typeof window.ufr21OpenSmartGroceryEMI
  }));
  expect(launcherState).toEqual({ router: 'function', cycle: 'function', task: 'function', school: 'function', emi: 'function' });
  const cards = page.locator('#frFeatureLaunchCards .fr-feature-launch-card');
  await expect(cards).toHaveCount(4);

  await cards.filter({ hasText: 'Smart Grocery EMI' }).click();
  await expect(page.locator('#ufr21WorkflowModal')).toHaveClass(/open/);
  await expect(page.locator('#ufr21EmiForm')).toBeVisible();
  await page.locator('#ufr21Close').click();

  await cards.filter({ hasText: 'Vidyalaya' }).click();
  const school = page.locator('#frVSchoolOverlay');
  const schoolContent = school.locator('#frVSchoolContent');
  await expect(school).toHaveClass(/open/);
  await expect(schoolContent).toContainText('Select your role');

  for (const role of ['Teacher', 'Student', 'Parent']) {
    await schoolContent.locator('.fr-vschool-nav button').filter({ hasText: role }).click();
    await schoolContent.getByRole('button', { name: 'Create account / Register' }).click();
    await expect(schoolContent).toContainText(role + ' Registration');
    await expect(schoolContent.locator('#frVRegName')).toBeVisible();
    await expect(schoolContent.locator('#frVRegPhone')).toBeVisible();
    if (role === 'Teacher') await expect(schoolContent.locator('#frVRegExperience')).toBeVisible();
    if (role === 'Student') await expect(schoolContent.locator('#frVRegSchool')).toBeVisible();
    if (role === 'Parent') await expect(schoolContent.locator('#frVRegStudent')).toBeVisible();
    await schoolContent.getByRole('button', { name: '← Back to Login' }).click();
  }
  await page.locator('#frVSchoolOverlay .fr-vschool-close').click();

  await cards.filter({ hasText: 'TASKO' }).click();
  await expect(page.locator('#ufr21WorkflowModal')).toHaveClass(/open/);
  await expect(page.locator('#ufr21WorkflowContent')).toContainText('TASKO');
  await page.locator('#ufr21Close').click();

  await cards.filter({ hasText: 'Cycle Delivery' }).click();
  await expect(page.locator('#frCycleCustomerModal')).toHaveClass(/open/);

  expect(dialogs).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('Smart Grocery EMI opens with explicit pending lender integration disclosure', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await dismissWelcome(page);
  await page.evaluate(() => window.ufr21OpenSmartGroceryEMI());
  const modal = page.locator('#ufr21WorkflowModal');
  await expect(modal).toHaveClass(/open/);
  await expect(modal.locator('#ufr21EmiForm')).toBeVisible();
  await expect.poll(() => modal.locator('input[name="consent"]').evaluate(el => el.required)).toBe(true);
  await expect(modal.locator('#ufr21EmiStatus')).toContainText('Credit scoring and lender decision integration are still pending');
  await expect(modal).toContainText('not sent to a credit bureau or lender by this screen');
  await expect(modal.locator('#ufr21EmiStoreSelect')).toBeVisible();
  await expect(modal.locator('#ufr21EmiProducts')).toContainText('Choose a local store');
  await expect(modal).not.toContainText('Sample catalogue prices for UI testing only');
  expect(errors).toEqual([]);
});

test('Home Smart Grocery EMI service card opens the EMI application modal', async ({ page }) => {
  const alerts = [];
  page.on('dialog', dialog => { alerts.push(dialog.message()); dialog.dismiss(); });
  await page.goto('/');
  await dismissWelcome(page);
  const card = page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Smart Grocery EMI' });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator('#ufr21WorkflowModal')).toHaveClass(/open/);
  await expect(page.locator('#ufr21EmiForm')).toBeVisible();
  expect(alerts).toEqual([]);
});

test('Smart Grocery EMI uses only the selected approved store catalogue, never sample products', async ({ page }) => {
  await page.goto('/');
  await dismissWelcome(page);
  await page.evaluate(() => window.ufr21OpenSmartGroceryEMI());
  const modal = page.locator('#ufr21WorkflowModal');
  await expect(modal.locator('#ufr21EmiStoreSelect')).toBeVisible();
  await expect(modal.locator('#ufr21EmiProducts')).toContainText('Choose a local store');
  await expect(modal.locator('[data-emi-add]')).toHaveCount(0);
  await expect(modal).not.toContainText('Rice & Grains');
  await expect(modal).not.toContainText('Dals & Pulses');
  await expect(modal).not.toContainText('Sample catalogue prices');
});

test('Smart Grocery EMI migrations enforce owner RLS, column grants and lender-backed approval', async () => {
  const base = readFileSync('supabase/migrations/20261208161800_smart_grocery_emi_applications_and_admin_review.sql', 'utf8');
  const grants = readFileSync('supabase/migrations/20261208161950_smart_grocery_emi_column_level_select_grants.sql', 'utf8');
  const rpc = readFileSync('supabase/migrations/20261208162041_smart_grocery_emi_private_admin_review_rpc.sql', 'utf8');
  expect(base).toContain('enable row level security');
  expect(base).toContain('(select auth.uid()) = customer_id');
  expect(base).toContain('credit_check_consent is true');
  expect(base).toContain('fr_smart_grocery_emi_reviews');
  expect(base).toContain("p_decision_source <> 'lender_partner'");
  expect(base).toContain('verified lender result');
  expect(grants).toContain('revoke select on table public.fr_smart_grocery_emi_applications from authenticated');
  expect(grants).toContain('grant select (');
  expect(rpc).toContain('security invoker');
  expect(rpc).toContain('private.fr_admin_review_smart_grocery_emi_internal');
  expect(rpc).toContain('revoke all on function public.fr_admin_review_smart_grocery_emi');
});


test('Smart Grocery EMI loads only approved grocery stores and their own live catalogue', async ({ page }) => {
  const storeA = '11111111-1111-4111-8111-111111111111';
  const storeB = '22222222-2222-4222-8222-222222222222';
  const calls = [];
  const mock = `
    window.__emiRpcCalls = [];
    window.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: null }, error: null }),
          getUser: async () => ({ data: { user: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          signOut: async () => ({ error: null })
        },
        from: () => ({ select: () => ({ eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          single: async () => ({ data: null, error: null })
        }) }) }),
        rpc: async (name, args) => {
          window.__emiRpcCalls.push({ name, args });
          if (name === 'fr_customer_list_approved_stores_geo') return { data: [
            { id: '${storeA}', business_name: 'Sri Lakshmi Kirana', partner_category: 'local_store', address: 'Main Road' },
            { id: '${storeB}', business_name: 'Fresh Basket Vegetables', partner_category: 'vegetables', address: 'Market Street' },
            { id: '33333333-3333-4333-8333-333333333333', business_name: 'Cafe Example', partner_category: 'restaurant', address: 'Town' }
          ], error: null };
          if (name === 'fr_customer_list_partner_catalogue' && args.p_store_id === '${storeA}') return { data: [
            { id: 'a-item-1', item_name: 'Rice 5 kg', category: 'Rice', unit: 'bag', price_paise: 32000, offer_price_paise: 30000, available: true }
          ], error: null };
          if (name === 'fr_customer_list_partner_catalogue' && args.p_store_id === '${storeB}') return { data: [
            { id: 'b-item-1', item_name: 'Tomatoes 1 kg', category: 'Vegetables', unit: 'kg', price_paise: 4500, offer_price_paise: null, available: true }
          ], error: null };
          return { data: [], error: null };
        }
      })
    };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: mock })
  );
  await page.goto('/');
  await dismissWelcome(page);
  await page.evaluate(() => {
    currentUser = { id: 'emi-customer-1' };
    window.ufr21OpenSmartGroceryEMI();
  });

  const modal = page.locator('#ufr21WorkflowModal');
  const stores = modal.locator('#ufr21EmiStoreSelect');
  await expect(stores.locator('option')).toHaveCount(3);
  await expect(stores).toContainText('Sri Lakshmi Kirana');
  await expect(stores).toContainText('Fresh Basket Vegetables');
  await expect(stores).not.toContainText('Cafe Example');

  await stores.selectOption(storeA);
  await expect(modal.locator('#ufr21EmiProducts')).toContainText('Rice 5 kg');
  await modal.locator('[data-emi-catalogue-id="a-item-1"]').click();
  await expect(modal.locator('#ufr21EmiCartRows')).toContainText('Rice 5 kg');

  await stores.selectOption(storeB);
  await expect(modal.locator('#ufr21EmiProducts')).toContainText('Tomatoes 1 kg');
  await expect(modal.locator('#ufr21EmiProducts')).not.toContainText('Rice 5 kg');
  await expect(modal.locator('#ufr21EmiCartRows')).not.toContainText('Rice 5 kg');
  const catalogueCalls = await page.evaluate(() => window.__emiRpcCalls.filter(x => x.name === 'fr_customer_list_partner_catalogue').map(x => x.args.p_store_id));
  expect(catalogueCalls).toEqual([storeA, storeB]);
});


test('Smart Grocery EMI requires a selected store and basket and persists their item snapshot', async () => {
  const html = readFileSync('index.html', 'utf8');
  const migration = readFileSync('supabase/migrations/20261208173000_smart_grocery_emi_store_basket_application.sql', 'utf8');
  expect(html).toContain('if(!emiSelectedStoreId||emiCart.size===0)');
  expect(html).toContain('selected_store_id:emiSelectedStoreId');
  expect(html).toContain('selected_store_name:');
  expect(html).toContain('selected_items:selectedItems');
  expect(html).toContain('selected_basket_total_paise:basketTotalPaise');
  expect(html).toContain('catalogue_item_id:String(id)');
  expect(migration).toContain('selected_store_id uuid references public.profiles(id)');
  expect(migration).toContain('selected_items jsonb');
  expect(migration).toContain('selected_basket_total_paise bigint');
  expect(migration).toContain('grant insert (');
});


test('Smart Grocery EMI submission persists the selected approved store and exact basket snapshot', async ({ page }) => {
  const storeId = '44444444-4444-4444-8444-444444444444';
  const itemId = 'emi-rice-item';
  const mock = `
    window.__emiSubmittedPayload = null;
    window.supabase = {
      createClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: null }, error: null }),
          getUser: async () => ({ data: { user: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          signOut: async () => ({ error: null })
        },
        from: (table) => {
          let inserted = null;
          const chain = {
            select() { return chain; },
            eq() { return chain; },
            order() { return chain; },
            limit() { return chain; },
            maybeSingle: async () => ({ data: null, error: null }),
            single: async () => ({ data: inserted ? { id: 'emi-app-123', status: 'submitted', created_at: '2026-12-08T00:00:00Z' } : null, error: null }),
            insert(value) { inserted = value; window.__emiSubmittedPayload = value; return chain; },
            then(resolve, reject) { return Promise.resolve({ data: [], error: null }).then(resolve, reject); }
          };
          return chain;
        },
        rpc: async (name, args) => {
          if (name === 'fr_customer_list_approved_stores_geo') return { data: [
            { id: '${storeId}', business_name: 'Sri Lakshmi Kirana', partner_category: 'local_store', address: 'Main Road' }
          ], error: null };
          if (name === 'fr_customer_list_partner_catalogue' && args.p_store_id === '${storeId}') return { data: [
            { id: '${itemId}', item_name: 'Rice 5 kg', category: 'Rice', unit: 'bag', price_paise: 32000, offer_price_paise: 30000, available: true }
          ], error: null };
          return { data: [], error: null };
        }
      })
    };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: mock })
  );
  await page.goto('/');
  await dismissWelcome(page);
  await page.evaluate(() => {
    currentUser = { id: 'emi-customer-123' };
    window.ufr21OpenSmartGroceryEMI();
  });
  const modal = page.locator('#ufr21WorkflowModal');
  await modal.locator('#ufr21EmiStoreSelect').selectOption(storeId);
  await modal.locator('[data-emi-catalogue-id="' + itemId + '"]').click();
  await modal.locator('input[name="name"]').fill('Test Customer');
  await modal.locator('input[name="phone"]').fill('9876543210');
  await modal.locator('select[name="occupation"]').selectOption('SALARIED');
  await modal.locator('select[name="incomeRange"]').selectOption('20000_30000');
  await modal.locator('select[name="scoreAvailability"]').selectOption('NO_HISTORY');
  await modal.locator('input[name="consent"]').check();
  await modal.locator('#ufr21EmiForm button[type="submit"]').click();

  await expect.poll(() => page.evaluate(() => window.__emiSubmittedPayload?.selected_store_id)).toBe(storeId);
  const payload = await page.evaluate(() => window.__emiSubmittedPayload);
  expect(payload.customer_id).toBe('emi-customer-123');
  expect(payload.selected_store_name).toBe('Sri Lakshmi Kirana');
  expect(payload.selected_items).toEqual([{
    catalogue_item_id: itemId,
    item_name: 'Rice 5 kg',
    category: 'Rice',
    unit: 'bag',
    quantity: 1,
    unit_price_paise: 30000,
    line_total_paise: 30000
  }]);
  expect(payload.selected_basket_total_paise).toBe(30000);
});


test('Admin Smart Grocery EMI review displays the selected store and verified basket snapshot', async () => {
  const html = readFileSync('index.html', 'utf8');
  const start = html.indexOf('window.frAdminLoadSmartGroceryEmiApplications=async function(){');
  expect(start).toBeGreaterThanOrEqual(0);
  const end = html.indexOf('function requireLogin(action)', start);
  expect(end).toBeGreaterThan(start);
  const adminReview = html.slice(start, end);
  expect(adminReview).toContain('selected_store_id');
  expect(adminReview).toContain('selected_store_name');
  expect(adminReview).toContain('selected_items');
  expect(adminReview).toContain('selected_basket_total_paise');
  expect(adminReview).toContain('Selected store: ');
  expect(adminReview).toContain('Basket total: ₹');
  expect(adminReview).toContain('item.quantity');
  expect(adminReview).toContain('item.line_total_paise');
});


test('Smart Grocery EMI basket migration validates the selected approved store and live catalogue snapshot', async () => {
  const migration = readFileSync('supabase/migrations/20261208173000_smart_grocery_emi_store_basket_application.sql', 'utf8');
  expect(migration).toContain('partner_approval_status');
  expect(migration).toContain("in ('local_store','vegetables')");
  expect(migration).toContain('fr_partner_catalogue_items');
  expect(migration).toContain("catalogue_item_id");
  expect(readFileSync('index.html', 'utf8')).toContain('catalogue_item_id:String(id)');
  expect(migration).toContain('available = true');
  expect(migration).toContain('prescription_required');
  expect(migration).toContain('v_total <> new.selected_basket_total_paise');
  expect(migration).toContain('trg_fr_validate_smart_grocery_emi_basket');
  const html = readFileSync('index.html', 'utf8');
  expect(html).toContain('x.available===true&&x.prescription_required!==true');
});
