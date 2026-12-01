import { test, expect } from '@playwright/test';

test.describe('Customer registration workflow using isolated mocks', () => {
  async function setup(page, existingProfile = null) {
    await page.goto('/');
    await page.evaluate((existing) => {
      window.openAuth('register', 'customer');
      window.frRequestedRegPhone = '9876543210';
      window.callApitxtOtp = async ({ action, mobile, otp }) => {
        if (action === 'verify') return { verified: true, session: { access_token: 'mock-access', refresh_token: 'mock-refresh' } };
        return { ok: true, message: 'Mock OTP sent' };
      };
      window.sb.auth.setSession = async () => ({ data: { user: { id: 'mock-user-123', phone: '+919876543210' } }, error: null });
      window.sb.auth.updateUser = async () => ({ data: {}, error: null });
      const profileChain = {
        select: () => profileChain,
        eq: () => profileChain,
        maybeSingle: async () => ({ data: existing, error: null }),
        insert: async (row) => { window.__insertedProfile = row; return { error: null }; },
        update: (row) => { window.__updatedProfile = row; return { eq: async () => ({ error: null }) }; }
      };
      window.sb.from = () => profileChain;
      window.acceptSession = async (user) => { window.__acceptedUser = user; };
    }, existingProfile);
    await page.locator('#regName').fill('Test Customer');
    await page.locator('#regPhone').fill('9876543210');
    await page.locator('#regAddress').fill('Test address, Tekkali');
    await page.locator('#terms').check();
    await page.locator('#regOtp').fill('123456');
  }

  test('verified customer registration creates profile and accepts session', async ({ page }) => {
    await setup(page);
    await page.getByRole('button', { name: /Verify OTP & Complete Registration/i }).click();
    await expect(page.locator('#message')).toContainText(/Registration verified/i);
    const state = await page.evaluate(() => ({ inserted: window.__insertedProfile, accepted: window.__acceptedUser }));
    expect(state.inserted).toMatchObject({ id: 'mock-user-123', role: 'customer', full_name: 'Test Customer', phone: '+919876543210', address: 'Test address, Tekkali' });
    expect(state.accepted).toMatchObject({ id: 'mock-user-123' });
  });

  test('existing customer profile is updated without replacing its primary id', async ({ page }) => {
    await setup(page, { id: 'mock-user-123', role: 'customer' });
    await page.getByRole('button', { name: /Verify OTP & Complete Registration/i }).click();
    await expect(page.locator('#message')).toContainText(/Registration verified/i);
    const update = await page.evaluate(() => window.__updatedProfile);
    expect(update).toMatchObject({ full_name: 'Test Customer', phone: '+919876543210', address: 'Test address, Tekkali' });
    expect(update).not.toHaveProperty('id');
  });

  test('existing non-customer account cannot be overwritten through customer registration', async ({ page }) => {
    await setup(page, { id: 'mock-user-123', role: 'driver' });
    await page.getByRole('button', { name: /Verify OTP & Complete Registration/i }).click();
    await expect(page.locator('#message')).toContainText(/already linked to another account/i);
    expect(await page.evaluate(() => window.__insertedProfile || window.__updatedProfile)).toBeFalsy();
  });
});
