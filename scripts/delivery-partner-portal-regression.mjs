import fs from 'node:fs';
import assert from 'node:assert/strict';

const migration=fs.readFileSync('supabase/migrations/20261205100000_delivery_partner_identity_and_earnings.sql','utf8');
const batchMigration=fs.readFileSync('supabase/migrations/20261205143000_delivery_partner_batch_enforcement.sql','utf8');
const batchScopeCorrection=fs.readFileSync('supabase/migrations/20261206100000_delivery_partner_batch_scope_correction.sql','utf8');
const html=fs.readFileSync('delivery-partner.html','utf8');
const customerHtml=fs.readFileSync('index.html','utf8');
const completionMigration=fs.readFileSync('supabase/migrations/20261206130000_unified_service_completion_codes.sql','utf8');
const completionGuardMigration=fs.readFileSync('supabase/migrations/20261206140000_enforce_completion_code_before_closeout.sql','utf8');
const groceryFeedMigration=fs.readFileSync('supabase/migrations/20261207170000_delivery_partner_grocery_assigned_job_feed.sql','utf8');

const tests=[
 ['customer sees a booking-specific six-digit code in Orders and active ride tracking',customerHtml.includes("function frRenderServiceCompletionCode(code,serviceLabel,container,bookingId=null,serviceType=null)")&&customerHtml.includes("if(id==='orders'&&typeof frLoadCustomerCompletionCodes==='function')frLoadCustomerCompletionCodes()")&&customerHtml.includes("p_service_type:serviceType,p_booking_id:row.id")&&customerHtml.includes("type:'GROCERY'")],
 ['delivery partner portal never renders or requests the customer code value',!html.includes('j.completion_code')&&!html.includes('j.delivery_code')&&!html.includes('completionCode')&&html.includes("client.rpc('fr_partner_verify_service_completion_code'")],
 ['FR partner code sequence exists',migration.includes('fr_delivery_partner_code_seq')],
 ['unique FR partner code index exists',migration.includes('profiles_delivery_partner_code_uidx')],
 ['code trigger runs for delivery partner categories',migration.includes('before insert or update of role,partner_category')],
 ['earnings ledger has idempotent source key',migration.includes('unique(partner_user_id,source_type,source_id)')],
 ['earnings ledger has pending/settled/cancelled states',migration.includes("('pending','settled','cancelled')")],
 ['earnings ledger RLS is enabled',migration.includes('enable row level security')],
 ['earnings RPC is authenticated-only',migration.includes('grant execute on function public.fr_delivery_partner_portal_my_earnings() to authenticated')],
 ['registration profile photos are compressed to 950 KB before storage upload',html.includes('compressPartnerProfilePhoto')&&html.includes('const targetBytes=950*1024')&&html.includes('compressPartnerProfilePhoto(photo)')],
 ['existing partner profile photo updates are compressed before upload',html.includes('optimizedPhoto=await compressPartnerProfilePhoto(profilePhotoFile)')&&html.includes("upload(path,optimizedPhoto")],
 ['profile photo upload enforces a 1 MB output and accepts source images up to 10 MB',html.includes("file.size>(kind==='profile'?1024*1024:2*1024*1024)")&&html.includes('file.size>10*1024*1024')],
 ['portal displays FR code in profile',html.includes('id="profileCodeValue"')],
 ['portal loads earnings from secured RPC',html.includes("client.rpc('fr_delivery_partner_portal_my_earnings')")],
 ['portal shows pending and settled payout lists',html.includes('id="pendingSettlementList"')&&html.includes('id="settlementHistoryList"')],
 ['portal has ten working slot options',html.includes('Array.from({length:10}')],
 ['slot save stays disabled until at least one slot is selected',html.includes('n===0||n>10')],
 ['slot save validates selection and restores its button state after saving',html.includes('between 1 and 10 slots')&&html.includes("saveButton.textContent='Save slots'" )],
 ['tenth slot handles midnight rollover',html.includes('const endDate=i===9?')],
 ['portal links back to Main App and exposes the existing partner login/register flow',html.includes('href="./index.html"')&&html.includes('Partner Login / Register')&&html.includes("storageKey:'friend-ride-auth-v1'")],
 ['portal exposes authenticated logout using shared Supabase session',html.includes("client.auth.signOut()")&&html.includes('id="partnerLogout"')],
 ['portal displays ten-order batch progress separately from working-time slots',html.includes("' · Completed '+(b.completed_in_batch||0)+'/10 · Active '+")&&html.includes('A slot is a working time window. A delivery/ride assignment is a separate job.')],
 ['batch guard serializes partner acceptances',batchMigration.includes('pg_advisory_xact_lock')],
 ['batch counts courier Shop, Food, Parcel and Cycle assignments',['shop_delivery_assignments','fr_food_deliveries','fr_parcel_orders','fr_cycle_delivery_orders'].every(name=>batchScopeCorrection.includes(name))],
 ['Shop-owner notified offers stay outside courier batch enforcement',(()=>{const marker='create or replace function public.fr_accept_partner_order';const fn=batchScopeCorrection.split(marker)[1]||'';const body=fn.split('as $')[1]?.split('$;')[0]||'';return fn.length>0&&body.length>0&&!body.includes('fr_delivery_partner_assert_batch_capacity');})()],
 ['cancelled, rejected and failed orders are excluded from active count',batchMigration.includes("'cancelled','canceled','rejected','failed'")],
 ['batch progress RPC is authenticated-only',batchMigration.includes('fr_delivery_partner_portal_my_batch')&&batchMigration.includes('to authenticated')],
 ['Food, Parcel and Cycle courier acceptance enforce batch capacity',['fr_delivery_partner_accept_food','fr_driver_accept_parcel','fr_cycle_delivery_accept_order'].every(name=>batchMigration.includes(name)&&batchMigration.includes('fr_delivery_partner_assert_batch_capacity'))],
 ['portal renders live 10-order batch progress',html.includes('fr_delivery_partner_portal_my_batch')&&html.includes('partnerBatchStatus')],
 ['portal combines delivery and ride bookings in one assignments feed while counting each source once',html.includes('render(delivery,deliveries')&&html.includes('render(rides,trips')&&html.includes("new Set(['RIDE','ERS_RRS'])")&&html.includes('activeDeliveries=deliveries.filter')&&html.includes('activeRides=trips.filter')&&html.includes('activeDeliveries+activeRides')],
 ['portal discovers available Grocery offers through the authenticated feed and claims the selected assignment',html.includes("client.rpc('fr_delivery_partner_list_available_grocery')")&&html.includes("client.rpc('fr_delivery_partner_claim_grocery'")],
 ['portal advances Grocery pickup and dispatch through its authenticated status RPC',html.includes("fr_delivery_partner_update_grocery_status")&&html.includes("p_status:next")&&html.includes("GROCERY:['out_for_delivery','on_the_way']")&&html.includes('fr_delivery_partner_update_grocery_status')],
 ['portal exposes individual Parcel/Cycle/Shop/Food/Goods/Grocery feed errors',html.includes("['Parcel',parcelResult.error]")&&html.includes("['Cycle Delivery',cycleResult.error]")&&html.includes("['Shop / Friend Mart offers',shopResult.error]")&&html.includes("['Food Delivery',foodResult.error]")&&html.includes("['Goods Delivery',goodsResult.error]")&&html.includes("['Grocery Delivery',groceryResult.error]")],
 ['Grocery assignments are joined by assigned delivery partner, not shop owner',groceryFeedMigration.includes('from public.fr_market_delivery_assignments a')&&groceryFeedMigration.includes('where a.driver_id=v_uid')&&!groceryFeedMigration.includes('from public.fr_market_orders m where m.partner_id=v_uid')],
 ['Grocery assigned feed keeps authenticated execute permission',groceryFeedMigration.includes('revoke all on function public.fr_delivery_partner_portal_list_jobs() from public,anon')&&groceryFeedMigration.includes('grant execute on function public.fr_delivery_partner_portal_list_jobs() to authenticated')],
 ['portal warns when dispatch feed results are incomplete',html.includes('available jobs may be incomplete')],
 ['Cycle Delivery accept requires a returned order row before success',html.includes("job.kind==='CYCLE'?Boolean(result.data?.id):result.data===true")&&html.includes('already accepted or is unavailable')],
 ['portal advances Cycle Delivery through its existing status RPC',html.includes("fr_cycle_delivery_update_status")&&html.includes("Pickup Completed")&&html.includes("On the Way")],
 ['Cycle Delivery status success requires the updated order row',html.includes("result.error||!result.data?.id")&&html.includes('Cycle status update failed:')&&html.includes('Not confirmed')],
 ['Goods status success requires an explicit server ok response',html.includes("result.error||result.data?.ok!==true")&&html.includes('Goods status update failed:')&&html.includes('Server did not confirm.')],
 ['portal verifies Parcel recipient OTP using the existing secure RPC',html.includes("fr_driver_verify_parcel_delivery_otp")&&html.includes('6-digit delivery code')&&html.includes('Code verification failed')],
 ['active assignment count includes both delivery jobs and ride trips',html.includes('activeDeliveries+activeRides')],
 ['empty earnings ledger is not labelled as verified income',html.includes('No verified earnings entries yet')&&html.includes('No verified earnings entries recorded yet')],
 ['partner portal verifies customer completion codes for assigned ride and delivery jobs',html.includes("client.rpc('fr_partner_verify_service_completion_code'")&&html.includes('Customer Random 6-digit Delivery Code')&&html.includes('Confirm Delivery with Random Code')],
 ['Goods and Cycle delivery cannot be marked delivered through the old status buttons',!html.includes("out_for_delivery:'delivered'")&&!html.includes("'On the Way':'Delivered'")],
 ['completion codes are hashed, expire, and have a bounded attempt count',completionMigration.includes('extensions.digest(convert_to(v_code')&&completionMigration.includes("interval '7 days'")&&completionMigration.includes('max_attempts integer not null default 5')],
 ['customer and partner completion RPCs are authenticated-only',completionMigration.includes('grant execute on function public.fr_customer_issue_service_completion_code(text,uuid) to authenticated')&&completionMigration.includes('grant execute on function public.fr_partner_verify_service_completion_code(text,uuid,text) to authenticated')],
 ['legacy ride, goods, cycle and ERS/RRS closeout endpoints require verified customer code',completionGuardMigration.includes('Customer completion code verification is required')&&completionGuardMigration.includes("service_type='RIDE'")&&completionGuardMigration.includes("service_type='GOODS'")&&completionGuardMigration.includes("service_type='CYCLE'")&&completionGuardMigration.includes("service_type='ERS_RRS'")],
 ['customer completion cards are unique per booking, not just per service',customerHtml.includes('card.dataset.bookingId=bookingKey')&&customerHtml.includes('card.dataset.serviceType=String(serviceType||')&&customerHtml.includes('card.dataset.bookingId===bookingKey')],
 ['customer receives completion codes only after service handoff status',customerHtml.includes('const readyStatuses={')&&customerHtml.includes("RIDE:['ongoing']")&&customerHtml.includes("CYCLE:['on the way','on_the_way']")&&customerHtml.includes("ERS_RRS:['assigned']")&&customerHtml.includes("if(!(readyStatuses[serviceType]||[]).includes(status))continue;")],
 ['customer order refresh removes stale code cards only for successfully loaded service types',customerHtml.includes("loadedTypes.has(card.dataset.serviceType)&&!activeKeys.has(key)")],
 ['new ride booking does not expose a completion code before driver starts the ride',(()=>{const start=customerHtml.indexOf('async function saveRideRequest');const end=customerHtml.indexOf('function validateSchedule',start);return start>=0&&end>start&&!customerHtml.slice(start,end).includes('fr_customer_issue_service_completion_code');})()],
 ['partner completion code entry states match server-supported finalization states',html.includes("GOODS:['out_for_delivery']")&&html.includes("ERS_RRS:['assigned']")&&html.includes("STATION:['assigned']")&&html.includes("CYCLE:['on the way','on_the_way']")],
 ['Aadhaar validation accepts exactly 12 digits',html.includes("!/^\\d{12}$/.test(aadhaar)")],
 ['partner completion code requires six digits and retries safely on failed verification',html.includes("!/^\\d{6}$/.test(otp.value.trim())")&&html.includes("verify.disabled=true;verify.textContent='Verifying…'")&&html.includes("verify.textContent='Retry verification'")]
];
for(const [name,ok] of tests){assert.ok(ok,'Delivery partner regression failed: '+name);console.log('PASS '+name)}
console.log('Delivery Partner Portal static regression: '+tests.length+'/'+tests.length+' PASS');
