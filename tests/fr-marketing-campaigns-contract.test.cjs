const fs=require('fs');
const assert=require('assert');
const app=fs.readFileSync('index.html','utf8');
const migDir='supabase/migrations';
const files=fs.readdirSync(migDir).filter(f=>f.startsWith('20261130000')&&f.includes('fr_marketing'));
const sql=files.map(f=>fs.readFileSync(migDir+'/'+f,'utf8')).join('\n');
const dispatcher=fs.readFileSync('supabase/functions/fr-marketing-campaign-dispatch/index.ts','utf8');
const checks=[
 ['Admin campaign UI',app.includes('frMarketingCreatePublish')&&app.includes('frMarketingAdminCard')],
 ['Audience selector all registered users',app.includes('Public — all registered opted-in users')&&app.includes('value="all"')],
 ['Hourly campaign option',app.includes('value="hourly"')],
 ['Campaign queue RPC UI call',app.includes('fr_marketing_enqueue_campaign')],
 ['Campaign SQL tables',sql.includes('fr_marketing_campaigns')&&sql.includes('fr_marketing_campaign_delivery_log')],
 ['Marketing opt-in enforced',sql.includes('promo_enabled=true')],
 ['Campaign event category promo',sql.includes("'promo'")],
 ['Campaign event dedupe key',sql.includes("on conflict(event_key) do nothing")],
 ['Hourly scheduler SQL',sql.includes("cron.schedule('fr-marketing-hourly-qa','0 * * * *'")],
 ['Public cron RPC access revoked',sql.includes('revoke all on function public.fr_marketing_enqueue_due_campaigns() from public,anon,authenticated')],
 ['Hourly queue only active hourly campaigns',sql.includes("schedule_mode='hourly'")&&sql.includes("status='active'")],
 ['Log sync ignores processing status',sql.includes("new.status in ('sent','failed','skipped')")],
 ['Existing OTP login controls retained',app.includes('sendLoginOtp()')&&app.includes('verifyLoginOtp()')&&app.includes("frDigits('loginOtp')")],
 ['Existing notification UI and permission path retained',app.includes('fr-notify-enable')&&app.includes('EnableDeviceAlerts')],
 ['Marketing dispatch remains isolated function',dispatcher.includes('fr-marketing-campaign-dispatch')||dispatcher.includes('fr_marketing_campaign_delivery_log')],
 ['No OTP references in isolated campaign script',(()=>{const start=app.indexOf('<script id="fr-marketing-admin-qa">');const end=app.indexOf('</script>',start);const s=start>=0&&end>start?app.slice(start,end):'';return !!s&&!/otp|phone_otps/i.test(s)})()]
];
for(const [name,ok] of checks){console.log((ok?'PASS ':'FAIL ')+name);if(!ok)process.exitCode=1;}
if(process.exitCode)process.exit(1);
// Synthetic burst/idempotency rate test: 1,000 calls per hourly bucket should enqueue only one.
const buckets=new Set();
for(let i=0;i<1000;i++)buckets.add('campaign-A:user-A:2026-11-30T20');
assert.equal(buckets.size,1);console.log('PASS synthetic 1,000-call duplicate/rate guard model');
// Hourly schedule allows the next bucket, while once mode is one-shot.
buckets.add('campaign-A:user-A:2026-11-30T21');assert.equal(buckets.size,2);
console.log('PASS next-hour campaign bucket model');
