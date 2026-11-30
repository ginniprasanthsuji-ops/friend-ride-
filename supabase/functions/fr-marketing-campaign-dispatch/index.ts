import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS"};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return respond({error:"POST required"},405);
 const url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const pub=Deno.env.get("FR_VAPID_PUBLIC_KEY"),priv=Deno.env.get("FR_VAPID_PRIVATE_KEY");
 if(!url||!service)return respond({error:"Server configuration missing"},500);
 if(!pub||!priv)return respond({error:"VAPID configuration missing"},503);
 const auth=req.headers.get("Authorization")||"";
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:userData,error:userErr}=await admin.auth.getUser(auth.replace(/^Bearer\s+/i,""));
 if(userErr||!userData.user)return respond({error:"Authentication required"},401);
 const {data:adminRow}=await admin.from("admin_users").select("user_id").eq("user_id",userData.user.id).maybeSingle();
 if(!adminRow)return respond({error:"Admin permission required"},403);
 let input:{campaign_id?:string;mode?:"send"|"hourly"};try{input=await req.json()}catch{return respond({error:"Invalid JSON"},400)}
 if(!input.campaign_id)return respond({error:"campaign_id required"},400);
 const {data:campaign,error:campaignErr}=await admin.from("fr_marketing_campaigns").select("*").eq("id",input.campaign_id).single();
 if(campaignErr||!campaign)return respond({error:"Campaign not found"},404);
 if(campaign.status!=="active")return respond({error:"Campaign is not active"},409);
 const now=new Date();
 if(campaign.schedule_mode==="hourly"&&campaign.last_sent_at&&now.getTime()-new Date(campaign.last_sent_at).getTime()<60*60*1000)
  return respond({error:"Hourly campaign already sent in the last hour",last_sent_at:campaign.last_sent_at},409);
 if(campaign.schedule_mode==="once"&&campaign.last_sent_at)return respond({error:"One-time campaign already sent"},409);
 const bucket=campaign.schedule_mode==="hourly"?new Date(Math.floor(now.getTime()/3600000)*3600000).toISOString():campaign.published_at||now.toISOString();
 const {data:profiles,error:profilesErr}=await admin.from("profiles").select("id,role").neq("role","admin");
 if(profilesErr)return respond({error:profilesErr.message},500);
 const role=campaign.audience==="customers"?"customer":campaign.audience==="drivers"?"driver":campaign.audience==="partners"?"partner":null;
 const eligible=(profiles||[]).filter(p=>(!role||p.role===role));
 if(!eligible.length){await admin.from("fr_marketing_campaigns").update({last_sent_at:now.toISOString()}).eq("id",campaign.id);return respond({attempted_users:0,sent:0,failed:0,note:"No eligible registered profiles in QA database"});}
 webpush.setVapidDetails(Deno.env.get("FR_VAPID_SUBJECT")||"mailto:support@friendride.in",pub,priv);
 let attempted=0,sent=0,failed=0,skipped=0;
 for(const p of eligible){
  const {data:pref}=await admin.from("fr_notification_preferences").select("promo_enabled,quiet_hours_enabled,quiet_hours_start,quiet_hours_end").eq("user_id",p.id).maybeSingle();
  if(!pref?.promo_enabled){skipped++;continue;}
  const {data:subs, error:subErr}=await admin.from("fr_push_subscriptions").select("id,endpoint,p256dh,auth_key").eq("user_id",p.id).eq("is_active",true);
  if(subErr){failed++;continue;}
  const log=await admin.from("fr_marketing_campaign_delivery_log").insert({campaign_id:campaign.id,user_id:p.id,delivery_bucket:bucket,status:"queued"}).select("id").maybeSingle();
  if(log.error?.code==="23505"){skipped++;continue;}
  if(log.error){failed++;continue;}
  let userSent=0,userFailed=0;
  for(const s of subs||[]){
   attempted++;
   try{
    await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_key}},JSON.stringify({title:campaign.title,body:campaign.body,data:{campaign_id:campaign.id,category:"promo"},url:"/"}),{TTL:3600,urgency:"normal"});
    userSent++;sent++;
    await admin.from("fr_push_subscriptions").update({last_success_at:now.toISOString()}).eq("id",s.id);
   }catch(e){
    userFailed++;failed++;
    const status=Number((e as {statusCode?:number}).statusCode||0);
    if(status===404||status===410)await admin.from("fr_push_subscriptions").update({is_active:false}).eq("id",s.id);
   }
  }
  await admin.from("fr_marketing_campaign_delivery_log").update({status:userSent?"sent":userFailed?"failed":"skipped",sent_count:userSent,failed_count:userFailed,completed_at:new Date().toISOString()}).eq("id",log.data.id);
 }
 await admin.from("fr_marketing_campaigns").update({last_sent_at:now.toISOString(),updated_at:now.toISOString()}).eq("id",campaign.id);
 return respond({campaign_id:campaign.id,eligible_users:eligible.length,attempted_subscriptions:attempted,sent,failed,skipped_users:skipped,consent_filter:"promo_enabled=true",bucket});
});
