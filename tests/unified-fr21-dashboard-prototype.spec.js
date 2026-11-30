import { test, expect } from '@playwright/test';

const prototype = '/prototypes/unified-friendride-2-1-dashboard-prototype.html';

test('Unified FR 2.1 dashboard prototype opens and exposes all role tabs', async ({ page }) => {
  await page.goto(prototype);
  await expect(page.getByText('FRIEND RIDE', { exact: false }).first()).toBeVisible();
  for (const tab of ['Service Hub', 'Cycle Delivery', 'Task Service', 'Teacher', 'Student', 'Parent', 'Learning Sessions']) {
    await expect(page.locator('nav').getByRole('button', { name: new RegExp(tab, 'i') })).toBeVisible();
  }
});

test('cycle delivery dashboard shows order details and lifecycle actions', async ({ page }) => {
  await page.goto(prototype);
  await page.getByRole('button', { name: 'Cycle Delivery', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cycle Delivery Partner' })).toBeVisible();
  await expect(page.getByText(/Customer: Priya/)).toBeVisible();
  await expect(page.getByText(/Pickup: Lakshmi Stores/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Delivered \/ Proof/ })).toBeVisible();
});

test('task dashboard has task inbox and lifecycle', async ({ page }) => {
  await page.goto(prototype);
  await page.getByRole('button', { name: 'Task Service', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Task Service Partner' })).toBeVisible();
  await expect(page.getByText(/AC Repair/).first()).toBeVisible();
  await expect(page.getByText(/Assigned → In Progress → Review → Completed/)).toBeVisible();
});

test('teacher and student dashboards show separated homework progress and remarks', async ({ page }) => {
  await page.goto(prototype);
  await page.getByRole('button', { name: 'Teacher', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vidyalaya · Teacher Desk' })).toBeVisible();
  await expect(page.getByText(/Daily progress entry/)).toBeVisible();
  await page.getByRole('button', { name: 'Student', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vidyalaya · Student Desk' })).toBeVisible();
  await expect(page.getByText(/Teacher Feedback & Daily Report/)).toBeVisible();
  await expect(page.getByText(/Review fractions and show each calculation step/)).toBeVisible();
});

test('parent and learning-session concept screens navigate', async ({ page }) => {
  await page.goto(prototype);
  await page.getByRole('button', { name: 'Parent', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vidyalaya · Parent Desk' })).toBeVisible();
  await page.getByRole('button', { name: 'Learning Sessions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vidyalaya · Learning Sessions' })).toBeVisible();
  await expect(page.getByText(/Schedule date\/time and session type/)).toBeVisible();
});
