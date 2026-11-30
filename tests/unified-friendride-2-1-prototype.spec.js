import { test, expect } from '@playwright/test';

test.describe('Unified FRIEND RIDE 2.1 dashboard prototype', () => {
  test('hub opens role-specific dashboards', async ({ page }) => {
    await page.goto('/prototypes/unified-friendride-2-1-dashboard-prototype.html');
    await expect(page.getByRole('heading', { name: 'Service Hub' })).toBeVisible();
    for (const [button, heading] of [
      ['Cycle Delivery', 'Cycle Delivery Partner'],
      ['Task Service', 'Task Service Partner'],
      ['Teacher', 'Vidyalaya · Teacher Desk'],
      ['Student', 'Vidyalaya · Student Desk'],
      ['Parent', 'Vidyalaya · Parent Desk'],
      ['Learning Sessions', 'Vidyalaya · Learning Sessions']
    ]) {
      await page.getByRole('button', { name: button, exact: true }).click();
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
  });

  test('cycle dashboard displays order/customer/pickup-drop details and lifecycle', async ({ page }) => {
    await page.goto('/prototypes/unified-friendride-2-1-dashboard-prototype.html');
    await page.getByRole('button', { name: 'Cycle Delivery', exact: true }).click();
    await expect(page.getByText('Order #CD5687 · Grocery delivery')).toBeVisible();
    await expect(page.getByText(/Customer: Priya/)).toBeVisible();
    await expect(page.getByText(/Pickup: Lakshmi Stores/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accept', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reject', exact: true })).toBeVisible();
    await expect(page.getByText(/Pickup → In Transit → Delivered/)).toBeVisible();
  });

  test('task dashboard shows service request details and task lifecycle', async ({ page }) => {
    await page.goto('/prototypes/unified-friendride-2-1-dashboard-prototype.html');
    await page.getByRole('button', { name: 'Task Service', exact: true }).click();
    await expect(page.getByText('AC Repair · #TS9074')).toBeVisible();
    await expect(page.getByText(/Location: Vijayawada/)).toBeVisible();
    await expect(page.getByText(/Assigned → In Progress → Review → Completed/)).toBeVisible();
  });

  test('teacher and student views remain separate and show progress/feedback', async ({ page }) => {
    await page.goto('/prototypes/unified-friendride-2-1-dashboard-prototype.html');
    await page.getByRole('button', { name: 'Teacher', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Vidyalaya · Teacher Desk' })).toBeVisible();
    await expect(page.getByText('Daily progress entry')).toBeVisible();
    await expect(page.getByText(/Student: Karthik R./)).toBeVisible();
    await page.getByRole('button', { name: 'Student', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Vidyalaya · Student Desk' })).toBeVisible();
    await expect(page.getByText('Teacher Feedback & Daily Report')).toBeVisible();
    await expect(page.getByText(/Review fractions and show each calculation step/)).toBeVisible();
  });

  test('parent and learning workflow screens render', async ({ page }) => {
    await page.goto('/prototypes/unified-friendride-2-1-dashboard-prototype.html');
    await page.getByRole('button', { name: 'Parent', exact: true }).click();
    await expect(page.getByText('Concerns / complaints')).toBeVisible();
    await page.getByRole('button', { name: 'Learning Sessions', exact: true }).click();
    await expect(page.getByText('Schedule date/time and session type')).toBeVisible();
    await expect(page.getByText('Completion summary & feedback')).toBeVisible();
  });
});
