import { test, expect } from '@playwright/test';

const supabaseMock = `
window.supabase = {
  createClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { user: { email: 'approved-partner@example.test' } } },
        error: null
      })
    },
    rpc: async (name) => {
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
      body: `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null},error:null})}})};`
    })
  );
  await page.goto('/delivery-partner.html');
  await expect(page.locator('#connectionState')).toHaveText('Sign-in required');
  await expect(page.locator('#profileState')).toContainText('sign in through the FRIEND RIDE Main App');
});
