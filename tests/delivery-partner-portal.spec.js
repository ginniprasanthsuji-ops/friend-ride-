import { test, expect } from '@playwright/test';

const supabaseMock = `
window.supabase = {
  createClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'partner-1', email: 'approved-partner@example.test' } } },
        error: null
      }),
      getUser: async () => ({ data: { user: { id: 'partner-1', email: 'approved-partner@example.test' } }, error: null }),
      signOut: async () => ({ error: null })
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
      id: 'partner-1', full_name: 'Test Partner', phone: '9000000001', role: 'partner',
      delivery_partner_code: 'FR001', partner_category: 'delivery', partner_approval_status: 'approved'
    }, error: null }) }) }) }),
    rpc: async (name) => {
      if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [{
        total_earnings_paise: 12500, pending_earnings_paise: 5000, settled_earnings_paise: 7500,
        settlement_status: 'pending', source_type: 'PARCEL', source_id: 'parcel-1',
        reference_code: 'FRP-1001', earning_amount_paise: 5000, created_at: '2026-12-05T08:00:00Z'
      }], error: null };
      if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
      if (name === 'fr_delivery_partner_portal_list_jobs') return {
        data: [
          { source_type: 'SHOP', source_id: 'shop-1', reference_code: 'SHOP-1001', status: 'accepted', pickup_label: 'Store', drop_label: 'Customer' },
          { source_type: 'RIDE', source_id: 'ride-1', reference_code: 'RIDE-1001', status: 'requested', pickup_label: 'Pickup', drop_label: 'Drop' }
        ], error: null
      };
      return { data: [], error: null };
    }
  })
};
`;

test('Delivery Partner Portal keeps assigned and available dispatch sections mounted', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: supabaseMock })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#connectionState')).toContainText('Partner feed connected');
  await expect(page.locator('#activeAssignmentCount')).toHaveText('2');
  await expect(page.locator('#profileCodeValue')).toHaveText('FR001');
  await expect(page.locator('#cornerPartnerName')).toHaveText('Test Partner');
  await expect(page.locator('#cornerTotalEarnings')).toHaveText('₹125.00');
  await page.locator('[data-open-tab="earnings"]').click();
  await expect(page.locator('#earnings')).toBeVisible();
  await expect(page.locator('#earningsPendingValue')).toHaveText('₹50.00');
  await expect(page.locator('#settlementHistoryList')).toContainText('No completed settlements yet');

  await page.locator('[data-tab="assignments"]').click();
  await expect(page.locator('#assignments')).toBeVisible();
  await expect(page.locator('#assignedJobs')).toContainText('SHOP · SHOP-1001');
  await expect(page.locator('#availableJobs')).toBeAttached();

  await page.locator('[data-tab="rides"]').click();
  await expect(page.locator('#rides')).toBeVisible();
  await expect(page.locator('#assignedRides')).toContainText('RIDE · RIDE-1001');
  expect(errors, 'uncaught portal JavaScript errors').toEqual([]);
});

test('Delivery Partner Portal explains sign-in when no shared session exists', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:null},error:null})}})};`
    })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#connectionState')).toHaveText('Sign-in required');
  await expect(page.locator('#profileState')).toContainText('sign in through the FRIEND RIDE Main App');
});

test('Delivery Partner Portal exposes ten selectable work windows and profile shortcut', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: supabaseMock })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#connectionState')).toContainText('Partner feed connected');
  await page.locator('[data-tab="slots"]').click();
  const slotInputs=page.locator('#slotChoices input[type="checkbox"]');
  await expect(slotInputs).toHaveCount(10);
  for (let i=0; i<10; i++) await slotInputs.nth(i).check();
  await expect(page.locator('#slotCount')).toHaveText('10 / 10');
  await expect(page.locator('#saveSlots')).toBeEnabled();
});


test('Delivery Partner Portal exposes logout for an authenticated shared session', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: supabaseMock })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#partnerLogout')).toBeVisible();
  await expect(page.locator('#partnerAccessMessage')).toContainText('Signed in as approved-partner@example.test');
  await page.locator('#partnerLogout').click();
});
