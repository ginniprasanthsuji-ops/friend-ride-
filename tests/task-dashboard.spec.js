import { test, expect } from '@playwright/test';

test('Task Service dashboard professional UI and tabs render', async ({ page }) => {
  await page.goto('/dashboards/task.html');
  await expect(page.getByRole('heading', { name: /Task Service Workspace/ })).toBeVisible();
  for (const metric of ['New Tasks','In Progress','Completed Today',"Today's Earnings"]) await expect(page.locator('.metric').filter({ hasText: metric })).toBeVisible();
  for (const tab of ['Task Requests','My Tasks','History']) await expect(page.getByRole('tab', { name:tab })).toBeVisible();
  await expect(page.getByRole('link', { name:/Return to App/i })).toBeVisible();
});

test('Task Service accept and lifecycle validation works locally', async ({ page }) => {
  await page.goto('/dashboards/task.html');
  await page.getByRole('button', { name:'Accept Task' }).first().click();
  await expect(page.getByRole('tab', { name:'My Tasks' })).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#myTaskState')).toHaveText('Accepted');
  await page.getByRole('button', { name:'Start Task' }).click();
  await expect(page.locator('#myTaskState')).toHaveText('In Progress');
  await page.getByRole('button', { name:'Submit for Review' }).click();
  await expect(page.locator('#taskActionStatus')).toContainText('work notes and a completion reference');
  await page.locator('#workNotes').fill('Demo work completed');
  await page.locator('#completionRef').fill('demo-ref-01');
  await page.getByRole('button', { name:'Submit for Review' }).click();
  await expect(page.locator('#myTaskState')).toHaveText('Review');
  await page.getByRole('button', { name:'Confirm Completion' }).click();
  await expect(page.locator('#myTaskState')).toHaveText('Completed');
});

test('Task request decline removes demo card and history tab is viewable', async ({ page }) => {
  await page.goto('/dashboards/task.html');
  await page.getByRole('button', { name:'Decline' }).first().click();
  await expect(page.locator('[data-task-id="TS-9074"]')).toHaveCount(0);
  await page.getByRole('tab', { name:'History' }).click();
  await expect(page.getByText('Completed · TS-9031')).toBeVisible();
});
