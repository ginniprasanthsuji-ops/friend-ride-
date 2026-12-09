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

async function expectPortalConnected(page) {
  const detail = await page.locator('#profileState').textContent();
  await expect(page.locator('#connectionState'), `Partner portal startup details: ${detail || 'no profile status'}`).toContainText('Partner feed connected');
}

test('Delivery Partner Portal keeps assigned and available dispatch sections mounted', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: supabaseMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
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
  await expect(page.locator('#assignedJobs tbody')).toContainText('SHOP');
  await expect(page.locator('#availableJobs')).toBeAttached();

  await expect(page.locator('#assignedRides tbody')).toContainText('RIDE');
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
  await expect(page.locator('#profileState')).toContainText('Please sign in using Partner Login above.');
});

test('Delivery Partner Portal exposes ten selectable work windows and profile shortcut', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: supabaseMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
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


test('Delivery Partner Portal accepts Goods jobs and enforces the pickup, COD and delivered sequence', async ({ page }) => {
  const goodsMock = `
  let goodsAccepted = false;
  let goodsStatus = 'accepted';
  window.supabase = {
    createClient: () => ({
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'goods-partner@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'goods-partner@example.test' } }, error: null }),
        signOut: async () => ({ error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'Goods Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR001', partner_category: 'goods', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name, args) => {
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_my_batch') return { data: {
          batch_number: 1, completed_in_batch: 0, active_orders: goodsAccepted ? 1 : 0, remaining_acceptances: goodsAccepted ? 9 : 10
        }, error: null };
        if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: goodsAccepted ? [{
          source_type: 'GOODS', source_id: 'goods-1', reference_code: 'FRG-1001',
          status: goodsStatus, pickup_label: 'Pickup location', drop_label: 'Delivery location'
        }] : [], error: null };
        if (name === 'fr_delivery_partner_list_available_goods') return { data: goodsAccepted ? [] : [{
          id: 'goods-1', tracking_id: 'FRG-1001', weight_kg: 20, created_at: '2026-12-06T08:00:00Z'
        }], error: null };
        if (name === 'fr_driver_accept_goods') { goodsAccepted = true; return { data: true, error: null }; }
        if (name === 'fr_driver_update_goods_status') {
          goodsStatus = args.p_new_status;
          return { data: { ok: true, goods_id: 'goods-1', status: goodsStatus }, error: null };
        }
        if (name === 'fr_partner_verify_service_completion_code') { goodsStatus = 'delivered'; return { data: true, error: null }; }
        return { data: [], error: null };
      }
    })
  };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: goodsMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  await expect(page.locator('#availableJobs')).toContainText('GOODS · FRG-1001');
  await page.getByRole('button', { name: 'Accept job' }).click();
  await expect(page.locator('#assignedJobs tbody tr').filter({ hasText: 'GOODS' })).toContainText('GOODS');
  await page.locator('#assignedJobs').getByRole('button', { name: 'Confirm pickup' }).click();
  await expect(page.locator('#assignedJobs')).toContainText('picked_up');
  await page.locator('#assignedJobs').getByRole('button', { name: 'Confirm payment & dispatch' }).click();
  await expect(page.locator('#assignedJobs')).toContainText('out_for_delivery');
  await page.locator('#assignedJobs').getByLabel('Customer random delivery code').fill('123456');
  await page.locator('#assignedJobs').getByRole('button', { name: 'Confirm Delivery with Random Code' }).click();
  await expect(page.locator('#assignedJobs')).toContainText('delivered');
});


test('Delivery Partner Portal advances Cycle Delivery using its existing status RPC', async ({ page }) => {
  let cycleStatus = 'Accepted';
  const cycleMock = `
  let cycleStatus = 'Accepted';
  window.supabase = {
    createClient: () => ({
      auth: {
        signOut: async () => ({ error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'cycle-partner@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'cycle-partner@example.test' } }, error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'Cycle Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR002', partner_category: 'cycle', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name, args) => {
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [{
          source_type: 'CYCLE', source_id: 'cycle-1', reference_code: 'CYC-1001',
          status: cycleStatus, pickup_label: 'Pickup', drop_label: 'Drop'
        }], error: null };
        if (name === 'fr_cycle_delivery_update_status') { cycleStatus = args.p_next_status; return { data: { id: 'cycle-1', status: cycleStatus }, error: null }; }
        if (name === 'fr_partner_verify_service_completion_code') { cycleStatus = 'Delivered'; return { data: true, error: null }; }
        return { data: [], error: null };
      }
    })
  };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: cycleMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  const cycleCard = page.locator('#assignedJobs tbody tr').filter({ hasText: 'CYCLE' });
  await cycleCard.getByRole('button', { name: 'Confirm pickup' }).click();
  await expect(cycleCard).toContainText('Pickup Completed');
  await cycleCard.getByRole('button', { name: 'Start delivery' }).click();
  await expect(cycleCard).toContainText('On the Way');
  await cycleCard.getByLabel('Customer random delivery code').fill('123456');
  await cycleCard.getByRole('button', { name: 'Confirm Delivery with Random Code' }).click();
  await expect(cycleCard).toContainText('Delivered');
});


test('Delivery Partner Portal accepts Grocery offers and completes pickup, dispatch and customer-code verification', async ({ page }) => {
  let groceryClaimed = false;
  let groceryStatus = 'accepted';
  const groceryMock = `
  let groceryClaimed = false;
  let groceryStatus = 'accepted';
  window.supabase = {
    createClient: () => ({
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => ({ error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'grocery-partner@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'grocery-partner@example.test' } } })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'Grocery Partner', phone: '9000000001', role: 'driver',
        delivery_partner_code: 'FR005', driver_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name, args) => {
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_my_batch') return { data: {
          batch_number: 1, completed_in_batch: 0, active_orders: groceryClaimed ? 1 : 0, remaining_acceptances: groceryClaimed ? 9 : 10
        }, error: null };
        if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: groceryClaimed ? [{
          source_type: 'GROCERY', source_id: 'grocery-order-1', reference_code: 'GRO-1001',
          status: groceryStatus, pickup_label: 'Store pickup', drop_label: 'Customer drop'
        }] : [], error: null };
        if (name === 'fr_delivery_partner_list_available_grocery') return { data: groceryClaimed ? [] : [{
          assignment_id: 'grocery-assignment-1', order_id: 'grocery-order-1',
          order_number: 'GRO-1001', created_at: '2026-12-07T08:00:00Z', amount: 450
        }], error: null };
        if (name === 'fr_delivery_partner_claim_grocery') { groceryClaimed = true; return { data: { ok: true }, error: null }; }
        if (name === 'fr_delivery_partner_update_grocery_status') {
          groceryStatus = args.p_status; return { data: { ok: true, status: groceryStatus }, error: null };
        }
        if (name === 'fr_partner_verify_service_completion_code') {
          groceryStatus = 'delivered'; return { data: true, error: null };
        }
        return { data: [], error: null };
      }
    })
  };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: groceryMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  await expect(page.locator('#availableJobs')).toContainText('GROCERY · GRO-1001');
  await page.getByRole('button', { name: 'Accept grocery order' }).click();
  const groceryCard = page.locator('#assignedJobs tbody tr').filter({ hasText: 'GROCERY' });
  await expect(groceryCard).toContainText('accepted');
  await groceryCard.getByRole('button', { name: 'Confirm pickup' }).click();
  await expect(groceryCard).toContainText('picked_up');
  await groceryCard.getByRole('button', { name: 'Start delivery' }).click();
  await expect(groceryCard).toContainText('out_for_delivery');
  await groceryCard.getByLabel('Customer random delivery code').fill('123456');
  await groceryCard.getByRole('button', { name: 'Confirm Delivery with Random Code' }).click();
  await expect(groceryCard).toContainText('delivered');
});

test('Delivery Partner Portal exposes Parcel recipient verification for an out-for-delivery job', async ({ page }) => {
  const parcelMock = `
  window.supabase = {
    createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'parcel-partner@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'parcel-partner@example.test' } } , error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'Parcel Partner', phone: '9000000001', role: 'driver',
        delivery_partner_code: 'FR003', driver_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name) => {
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [{
          source_type: 'PARCEL', source_id: 'parcel-1', reference_code: 'FRP-1001',
          status: 'out_for_delivery', pickup_label: 'Sender pickup', drop_label: 'Receiver drop'
        }], error: null };
        return { data: [], error: null };
      }
    })
  };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: parcelMock })
  );
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  const parcelRow = page.locator('#assignedJobs tbody tr').filter({ hasText: 'PARCEL' });
  await expect(parcelRow).toContainText('out_for_delivery');
  await expect(parcelRow.getByPlaceholder('6-digit delivery code')).toBeVisible();
  await expect(parcelRow.getByRole('button', { name: 'Verify code' })).toBeVisible();
});
test('Delivery Partner Portal does not report zero-row earnings as verified income', async ({ page }) => {
  const emptyLedgerMock = `
  window.supabase = {
    createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'new-partner@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'new-partner@example.test' } }, error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'New Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR004', partner_category: 'delivery', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name) => {
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [], error: null };
        return { data: [], error: null };
      }
    })
  };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: emptyLedgerMock })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#cornerEarningsCaption')).toHaveText('No verified earnings entries yet');
  await page.locator('[data-tab="earnings"]').click();
  await expect(page.locator('#earningsConnectionNotice')).toContainText('No verified earnings entries recorded yet');
});

test('Delivery Partner Portal enables slot saving only after selecting work windows', async ({ page }) => {
  const slotMock = `
    window.__savedSlotArgs = null;
    window.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'partner-1', email: 'slots@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'partner-1', email: 'slots@example.test' } }, error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'partner-1', full_name: 'Slots Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR010', partner_category: 'delivery', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name, args) => {
        if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_save_slots') { window.__savedSlotArgs = args; return { data: args.p_slots.length, error: null }; }
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_my_batch') return { data: { batch_number: 1, completed_in_batch: 0, active_orders: 0, remaining_acceptances: 10 }, error: null };
        return { data: [], error: null };
      }
    }) };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: slotMock })
  );
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="slots"]').click();
  const save = page.locator('#saveSlots');
  await expect(save).toBeDisabled();
  const inputs = page.locator('#slotChoices input[type="checkbox"]');
  await inputs.nth(0).check();
  await expect(page.locator('#slotCount')).toHaveText('1 / 10');
  await expect(save).toBeEnabled();
  await inputs.nth(1).check();
  await save.click();
  await expect.poll(() => page.evaluate(() => window.__savedSlotArgs?.p_slots?.length)).toBe(2);
  await expect(save).toBeDisabled();
  await inputs.nth(0).uncheck();
  await inputs.nth(1).uncheck();
  await expect(page.locator('#slotCount')).toHaveText('0 / 10');
  await expect(save).toBeDisabled();
});

test('Cycle Delivery accept does not show success when the RPC returns no order row', async ({ page }) => {
  const cycleMock = `
    window.__cycleAcceptCalls = 0;
    window.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'cycle-partner', email: 'cycle@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'cycle-partner', email: 'cycle@example.test' } }, error: null })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'cycle-partner', full_name: 'Cycle Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR-CYCLE-1', partner_category: 'cycle delivery', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name) => {
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [], error: null };
        if (name === 'fr_cycle_delivery_list_available_orders') return { data: [{ id: 'cycle-order-1', order_code: 'CYC-1001', service_type: 'Shopping' }], error: null };
        if (name === 'fr_cycle_delivery_accept_order') { window.__cycleAcceptCalls++; return { data: null, error: null }; }
        return { data: [], error: null };
      }
    }) };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: cycleMock })
  );
  let dialogMessage = '';
  page.on('dialog', async dialog => { dialogMessage = dialog.message(); await dialog.accept(); });
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  const availableJobsText = await page.locator('#availableJobs').innerText();
  await expect(page.locator('#availableJobs'), `Available dispatch feed: ${availableJobsText}`).toContainText('CYCLE · CYC-1001');
  const card = page.locator('#availableJobs .slot').filter({ hasText: 'CYCLE · CYC-1001' });
  await card.getByRole('button', { name: 'Accept job' }).click();
  await expect.poll(() => page.evaluate(() => window.__cycleAcceptCalls)).toBe(1);
  await expect.poll(() => dialogMessage).toContain('already accepted or is unavailable');
  await expect(card).toHaveCount(1);
  await expect(card.getByRole('button', { name: 'Accept job' })).toBeEnabled();
});


test('Cycle Delivery status does not show success when the RPC returns no updated order row', async ({ page }) => {
  const cycleMock = `
    window.__cycleStatusCalls = 0;
    window.supabase = { createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'cycle-partner', email: 'cycle@example.test' } } }, error: null }),
        getUser: async () => ({ data: { user: { id: 'cycle-partner', email: 'cycle@example.test' } } })
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
        id: 'cycle-partner', full_name: 'Cycle Partner', phone: '9000000001', role: 'partner',
        delivery_partner_code: 'FR-CYCLE-1', partner_category: 'cycle delivery', partner_approval_status: 'approved'
      }, error: null }) }) }) }),
      rpc: async (name) => {
        if (name === 'fr_delivery_partner_portal_my_earnings') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_slots') return { data: [], error: null };
        if (name === 'fr_delivery_partner_portal_list_jobs') return { data: [{
          source_type: 'CYCLE', source_id: 'cycle-order-1', reference_code: 'CYC-1002',
          status: 'Accepted', pickup_label: 'Pickup', drop_label: 'Drop'
        }], error: null };
        if (name === 'fr_cycle_delivery_update_status') { window.__cycleStatusCalls++; return { data: null, error: null }; }
        return { data: [], error: null };
      }
    }) };
  `;
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: cycleMock })
  );
  let dialogMessage = '';
  page.on('dialog', async dialog => { dialogMessage = dialog.message(); await dialog.accept(); });
  await page.goto('/delivery-partner.html');
  await expectPortalConnected(page);
  await page.locator('[data-tab="assignments"]').click();
  const card = page.locator('#assignedJobs tbody tr').filter({ hasText: 'CYCLE' });
  await card.getByRole('button', { name: 'Confirm pickup' }).click();
  await expect.poll(() => page.evaluate(() => window.__cycleStatusCalls)).toBe(1);
  await expect.poll(() => dialogMessage).toContain('Cycle status update failed: Not confirmed');
  await expect(card).toContainText('Accepted');
  await expect(card.getByRole('button', { name: 'Confirm pickup' })).toBeEnabled();
});
