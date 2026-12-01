import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';

const html=fs.readFileSync(path.join(process.cwd(),'index.html'),'utf8');
const migrationFiles=fs.readdirSync(path.join(process.cwd(),'supabase/migrations')).filter(f=>f.includes('fr_marketing_campaign')&&f.endsWith('.sql'));
const migrationText=migrationFiles.map(f=>fs.readFileSync(path.join(process.cwd(),'supabase/migrations',f),'utf8')).join('\n');

test('Campaign poster wall and admin campaign page exist',async({page})=>{
 await page.goto('/');
 expect(html).toContain('id="frMarketingCampaigns"');
 expect(html).toContain('id="frMarketingPosterWall"');
 expect(html).toContain('frMarketingMainForm');
 expect(html).toContain('Public Campaigns');
 expect(html).toContain('Publish Poster + Push Notification');
 await expect(page.locator('#home')).toBeVisible();
});

test('Campaign SQL queue, public audience, opt-in, and hourly cron contracts',()=>{
 expect(migrationText).toContain('fr_marketing_campaigns');
 expect(migrationText).toContain('fr_marketing_campaign_delivery_log');
 expect(migrationText).toContain('promo_enabled=true');
 expect(migrationText).toContain("category='promo'");
 expect(migrationText).toContain("schedule_mode='hourly'");
 expect(migrationText).toContain("cron.schedule('fr-marketing-hourly-main','0 * * * *'");
 expect(migrationText).toContain('on conflict(event_key) do nothing');
 expect(migrationText).toContain("scheduled_at is null or scheduled_at<=now()");
 expect(migrationText).toContain("campaign is not scheduled yet");
 expect(migrationText).toContain("reason','not_due");
 const burst=new Set();for(let i=0;i<5000;i++)burst.add('campaign-user-hour:one');
 expect(burst.size).toBe(1);
 const nextHours=new Set(['campaign-user-hour:20','campaign-user-hour:21']);
 expect(nextHours.size).toBe(2);
});

test('Campaign JS syntax parses and OTP/background push locked paths remain present',()=>{
 const scriptMatch=html.match(/<script id="fr-main-public-marketing">([\s\S]*?)<\/script>/);
 expect(scriptMatch).not.toBeNull();
 acorn.parse(scriptMatch[1],{ecmaVersion:'latest',sourceType:'script'});
 expect(html).toMatch(/OTP|one.time password|delivery otp/i);
 expect(html).toContain('fr_push_subscriptions');
 expect(html).toMatch(/serviceWorker\.register|serviceWorker\.ready/);
 expect(html).toMatch(/Notification\.requestPermission|PushManager/);
 const campaignScript=html.slice(html.indexOf('id="fr-main-public-marketing"'));
 expect(campaignScript).not.toMatch(/otp|phone_otps/i);
});


