import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parse } from 'acorn';

test('Every inline index script parses before service cards are wired', async () => {
  const html = readFileSync('index.html', 'utf8');
  const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
  const failures = [];
  for (const match of scripts) {
    if (/\\bsrc\\s*=/.test(match[1])) continue;
    const id = (match[1].match(/\\bid=["']([^"']+)["']/i) || [])[1] || 'anonymous inline script';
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
  await expect(page.locator('#ufr21WorkflowModal')).toHaveClass(/open/);
  await expect(page.locator('#ufr21WorkflowContent')).toContainText('Vidyalaya');
  await page.locator('#ufr21Close').click();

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
  await page.evaluate(() => window.ufr21OpenSmartGroceryEMI());
  const modal = page.locator('#ufr21WorkflowModal');
  await expect(modal).toHaveClass(/open/);
  await expect(modal.locator('#ufr21EmiForm')).toBeVisible();
  await expect(modal.locator('input[name="consent"]')).toBeRequired();
  await expect(modal.locator('#ufr21EmiStatus')).toContainText('Credit scoring and lender decision integration are still pending');
  await expect(modal).toContainText('not sent to a credit bureau or lender by this screen');
  await expect(modal).toContainText('Sample catalogue prices for UI testing only');
  expect(errors).toEqual([]);
});

test('Home Smart Grocery EMI service card opens the EMI application modal', async ({ page }) => {
  const alerts = [];
  page.on('dialog', dialog => { alerts.push(dialog.message()); dialog.dismiss(); });
  await page.goto('/');
  const card = page.locator('#frFeatureLaunchCards .fr-feature-launch-card').filter({ hasText: 'Smart Grocery EMI' });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator('#ufr21WorkflowModal')).toHaveClass(/open/);
  await expect(page.locator('#ufr21EmiForm')).toBeVisible();
  expect(alerts).toEqual([]);
});

test('Smart Grocery EMI sample basket calculates three equal monthly parts without losing paise', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.ufr21OpenSmartGroceryEMI());
  const modal = page.locator('#ufr21WorkflowModal');
  await modal.locator('[data-emi-add="Rice & Grains"]').click();
  await modal.locator('[data-emi-add="Dals & Pulses"]').click();
  await modal.locator('[data-emi-add="Cooking Essentials"]').click();
  await expect(modal.locator('#ufr21EmiTotal')).toHaveText('₹260');
  await expect(modal.locator('#ufr21EmiPart1')).toHaveText('₹86.66');
  await expect(modal.locator('#ufr21EmiPart2')).toHaveText('₹86.66');
  await expect(modal.locator('#ufr21EmiPart3')).toHaveText('₹86.68');
  await modal.locator('[aria-label="Increase Rice & Grains"]').click();
  await expect(modal.locator('#ufr21EmiTotal')).toHaveText('₹340');
  await modal.locator('[aria-label="Decrease Dals & Pulses"]').click();
  await expect(modal.locator('#ufr21EmiTotal')).toHaveText('₹280');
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
