import {test,expect} from '@playwright/test';
test('campaign manager compose, preview and draft save are demo-only',async({page})=>{
 await page.goto('/dashboards/campaign-manager.html');
 await expect(page.getByRole('heading',{name:'Campaign & Public Push'})).toBeVisible();
 await expect(page.locator('#sendBtn')).toBeDisabled();
 await page.locator('#campaignTitle').fill('Festival offer');
 await page.locator('#campaignMessage').fill('Special offer today');
 await page.locator('#campaignAudience').selectOption('drivers');
 await page.locator('#previewBtn').click();
 await expect(page.locator('#previewTitle')).toHaveText('Festival offer');
 await expect(page.locator('#previewMessage')).toHaveText('Special offer today');
 await expect(page.locator('#previewAudience')).toContainText('Drivers');
 await page.locator('#draftBtn').click();
 await expect(page.locator('#draftCount')).toHaveText('1');
 await expect(page.locator('#history')).toContainText('Festival offer');
 await expect(page.locator('#status')).toContainText('No push sent');
});
test('campaign send and hourly scheduler remain disabled pending backend safety',async({page})=>{
 await page.goto('/dashboards/campaign-manager.html');
 await expect(page.locator('#sendBtn')).toBeDisabled();
 await expect(page.locator('#hourlyToggle')).toBeDisabled();
});
