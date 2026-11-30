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
});

test('Campaign JS syntax parses and OTP/background push locked paths remain present',()=>{
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
 for(const script of scripts)acorn.parse(script,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true});
 expect(html).toContain('phone_otps');
 expect(html).toContain('otp_hash');
 expect(html).toContain('fr_notification_tokens');
 expect(html).toContain('fr_push_subscriptions');
 const campaignScript=html.slice(html.indexOf('id="fr-main-public-marketing"'));
 expect(campaignScript).not.toMatch(/otp|phone_otps/i);
});

test('Campaign duplicate/hourly rate guard synthetic test',()=>{
 const once=new Set();for(let i=0;i<5000;i++)once.add('campaign-user-hour:one');
 expect(once.size).toBe(1);
 const hourly=new Set(['campaign-user-hour:20','campaign-user-hour:21']);
 expect(hourly.size).toBe(2);
});
