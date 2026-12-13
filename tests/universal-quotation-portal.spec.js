import { test, expect } from '@playwright/test';

async function installUniversalQuoteMock(page, role, requestStatus = 'quoted', agentAllowed = false) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.setContent('<!doctype html><html><body><section id="orders"><div id="frCustomerMarketOrders"></div></section><section id="partnerOrders"></section><section id="adminDashboard"></section><section id="support"></section><script src="/universal-quotation-portal.js?v=9"></script></body></html>');
  await page.waitForFunction(() => !!window.frUniversalQuotationPortal);
  await page.evaluate(({ role, requestStatus, agentAllowed }) => {
    Object.defineProperty(window, 'currentUser', { configurable: true, value: { id: '00000000-0000-4000-8000-000000000111' } });
    Object.defineProperty(window, 'currentProfile', { configurable: true, value: { id: '00000000-0000-4000-8000-000000000111', role } });
    window.prompt = () => 'Please change the brand';
    const calls = [];
    window.__fruqCalls = calls;
    const rows = {
      fr_universal_quotation_requests: [{
        id: '00000000-0000-4000-8000-000000000222',
        category_name: 'Grocery',
        source: 'written',
        status: requestStatus,
        delivery_address: 'Tekkali',
        customer_note: '',
        created_at: '2026-12-13T06:00:00Z',
        updated_at: '2026-12-13T06:00:00Z',
        partner_id: '00000000-0000-4000-8000-000000000333'
      }],
      fr_universal_quotation_lines: [{
        id: '00000000-0000-4000-8000-000000000444',
        source: 'written',
        raw_text: 'Rice 5 kg',
        qty_text: '',
        partner_price_paise: requestStatus === 'quoted' ? 12500 : null,
        status: requestStatus === 'quoted' ? 'priced' : 'pending',
        partner_note: '',
        position: 0
      }],
      fr_universal_quotation_photos: [],
      fr_universal_quotation_versions: [{ version_number: 1, snapshot: { version: 1 }, created_at: '2026-12-13T06:00:00Z' }],
      fr_universal_quotation_photo_totals: []
    };
    const query = table => {
      const q = {
        select() { return q; }, eq() { return q; }, neq() { return q; }, order() { return q; },
        limit() { return Promise.resolve({ data: rows[table] || [], error: null }); },
        maybeSingle() { return Promise.resolve({ data: null, error: null }); },
        then(resolve, reject) { return Promise.resolve({ data: rows[table] || [], error: null }).then(resolve, reject); }
      };
      return q;
    };
    window.supabaseClientForFood = {
      from: table => query(table),
      storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }) }) },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'fr_partner_list_universal_quotations') return { data: [{
          quotation_id: '00000000-0000-4000-8000-000000000222',
          category_name: 'Grocery', source: 'written', customer_name: 'Test Customer',
          customer_phone: '9000000000', delivery_address: 'Tekkali', customer_note: '',
          created_at: '2026-12-13T06:00:00Z', status: requestStatus,
          lines: rows.fr_universal_quotation_lines, photos: []
        }], error: null };
        if (name === 'fr_partner_list_universal_requests') return { data: [], error: null };
        if (name === 'fr_is_universal_booking_agent') return { data: agentAllowed, error: null };
        if (name === 'fr_agent_list_approved_partners') return { data: [{ partner_id: '00000000-0000-4000-8000-000000000333', partner_name: 'Test Store', partner_category: 'Grocery' }], error: null };
        if (name === 'fr_agent_find_customer') return { data: [{ customer_id: '00000000-0000-4000-8000-000000000111', customer_name: 'Test Customer', customer_phone: '9000000000' }], error: null };
        if (name === 'fr_agent_create_phone_booking') return { data: '00000000-0000-4000-8000-000000000555', error: null };
        if (name === 'fr_agent_list_universal_bookings') return { data: [], error: null };
        if (name === 'fr_customer_universal_quotation_action') return { data: args.p_action === 'modify' ? 'modification_requested' : args.p_action === 'accept' ? 'accepted' : 'rejected', error: null };
        if (name === 'fr_partner_respond_universal_request') return { data: args.p_action === 'accept' ? 'accepted_by_partner' : 'partner_rejected', error: null };
        if (name === 'fr_partner_submit_universal_quote') return { data: { version: 2, total_paise: 12500 }, error: null };
        return { data: null, error: null };
      }
    };
    window.frUniversalQuotationPortal.refresh();
  }, { role, requestStatus, agentAllowed });
  await expect.poll(() => page.evaluate(() => !!document.querySelector('#frUniversalCustomerQuotes, #frUniversalPartnerQuotes'))).toBeTruthy();
}

test.describe('Universal quotation customer and partner portal', () => {
  test('customer can accept a received quotation through the protected RPC', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    await installUniversalQuoteMock(page, 'customer', 'quoted');
    await expect(page.locator('#frUniversalCustomerQuotes')).toContainText('Quotation total');
    await page.locator('[data-quote-action="accept"]').click();
    await expect.poll(() => page.evaluate(() => window.__fruqCalls.some(x => x.name === 'fr_customer_universal_quotation_action' && x.args.p_action === 'accept'))).toBeTruthy();
  });

  test('customer can reject a received quotation through the protected RPC', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    await installUniversalQuoteMock(page, 'customer', 'quoted');
    await page.locator('[data-quote-action="reject"]').click();
    await expect.poll(() => page.evaluate(() => window.__fruqCalls.some(x => x.name === 'fr_customer_universal_quotation_action' && x.args.p_action === 'reject'))).toBeTruthy();
  });

  test('customer can request quotation modifications with a note', async ({ page }) => {
    await installUniversalQuoteMock(page, 'customer', 'quoted');
    await page.locator('[data-quote-action="modify"]').click();
    await expect.poll(() => page.evaluate(() => window.__fruqCalls.some(x => x.name === 'fr_customer_universal_quotation_action' && x.args.p_action === 'modify' && x.args.p_message === 'Please change the brand'))).toBeTruthy();
  });

  test('partner can accept a request and send item prices as paise', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    await installUniversalQuoteMock(page, 'partner', 'accepted_by_partner');
    await expect(page.locator('#frUniversalPartnerQuotes')).toContainText('Rice 5 kg');
    await page.locator('[data-line-price]').fill('125');
    await page.locator('[data-submit-quote]').click();
    await expect.poll(() => page.evaluate(() => {
      const call = window.__fruqCalls.find(x => x.name === 'fr_partner_submit_universal_quote');
      return !!call && call.args.p_lines[0].price_paise === 12500;
    })).toBeTruthy();
  });

  test('partner request acceptance is sent to the protected RPC', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    await installUniversalQuoteMock(page, 'partner', 'requested');
    await page.locator('[data-partner-respond="accept"]').click();
    await expect.poll(() => page.evaluate(() => window.__fruqCalls.some(x => x.name === 'fr_partner_respond_universal_request' && x.args.p_action === 'accept'))).toBeTruthy();
  });

  test('support agent can create a phone booking and assign an approved partner', async ({ page }) => {
    await installUniversalQuoteMock(page, 'admin', 'quoted', true);
    await expect(page.locator('#frUniversalAgentPanel')).toBeVisible();
    await page.locator('#frAgentCustomerPhone').fill('9000000000');
    await expect(page.locator('#frAgentPartner option')).toHaveCount(2);
    await page.locator('#frAgentPartner').selectOption('00000000-0000-4000-8000-000000000333');
    await page.locator('#frAgentAddress').fill('Tekkali');
    await page.locator('#frAgentLines').fill('Rice 5 kg\\nCooking oil 1 litre');
    await page.locator('#frAgentCreate').click();
    await expect(page.locator('#frAgentCreateStatus')).toContainText('Phone booking created');
    await expect.poll(() => page.evaluate(() => {
      const call = window.__fruqCalls.find(x => x.name === 'fr_agent_create_phone_booking');
      return !!call && call.args.p_partner_id === '00000000-0000-4000-8000-000000000333' && call.args.p_lines.length === 2;
    })).toBeTruthy();
  });

});
