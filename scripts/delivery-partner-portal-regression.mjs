import fs from 'node:fs';
import assert from 'node:assert/strict';

const migration=fs.readFileSync('supabase/migrations/20261205100000_delivery_partner_identity_and_earnings.sql','utf8');
const batchMigration=fs.readFileSync('supabase/migrations/20261205143000_delivery_partner_batch_enforcement.sql','utf8');
const batchScopeCorrection=fs.readFileSync('supabase/migrations/20261206100000_delivery_partner_batch_scope_correction.sql','utf8');
const goodsMigration=fs.readFileSync('supabase/migrations/20261206160000_delivery_partner_goods_dispatch_and_batch.sql','utf8');
const html=fs.readFileSync('delivery-partner.html','utf8');

const tests=[
 ['FR partner code sequence exists',migration.includes('fr_delivery_partner_code_seq')],
 ['unique FR partner code index exists',migration.includes('profiles_delivery_partner_code_uidx')],
 ['code trigger runs for delivery partner categories',migration.includes('before insert or update of role,partner_category')],
 ['earnings ledger has idempotent source key',migration.includes('unique(partner_user_id,source_type,source_id)')],
 ['earnings ledger has pending/settled/cancelled states',migration.includes("('pending','settled','cancelled')")],
 ['earnings ledger RLS is enabled',migration.includes('enable row level security')],
 ['earnings RPC is authenticated-only',migration.includes('grant execute on function public.fr_delivery_partner_portal_my_earnings() to authenticated')],
 ['portal displays FR code in profile',html.includes('id="profileCodeValue"')],
 ['portal loads earnings from secured RPC',html.includes("client.rpc('fr_delivery_partner_portal_my_earnings')")],
 ['portal shows pending and settled payout lists',html.includes('id="pendingSettlementList"')&&html.includes('id="settlementHistoryList"')],
 ['portal has ten working slot options',html.includes('Array.from({length:10}')],
 ['tenth slot handles midnight rollover',html.includes('const endDate=i===9?')],
 ['portal links login and registration to existing Main App auth',html.includes('Login / Register in Main App')],
 ['portal exposes authenticated logout using shared Supabase session',html.includes("client.auth.signOut()")&&html.includes('id="partnerLogout"')],
 ['portal documents completed-only ten-order batches separately from slots',html.includes('Complete 10 delivery orders successfully')&&html.includes('Work slots are separate from order batches')],
 ['batch guard serializes partner acceptances',batchMigration.includes('pg_advisory_xact_lock')],
 ['batch counts courier Shop, Food, Parcel and Cycle assignments',['shop_delivery_assignments','fr_food_deliveries','fr_parcel_orders','fr_cycle_delivery_orders'].every(name=>batchScopeCorrection.includes(name))],
 ['Shop-owner notified offers stay outside courier batch enforcement',(()=>{const marker='create or replace function public.fr_accept_partner_order';const fn=batchScopeCorrection.split(marker)[1]||'';const body=fn.split('as $')[1]?.split('$;')[0]||'';return fn.length>0&&body.length>0&&!body.includes('fr_delivery_partner_assert_batch_capacity');})()],
 ['cancelled, rejected and failed orders are excluded from active count',batchMigration.includes("'cancelled','canceled','rejected','failed'")],
 ['batch progress RPC is authenticated-only',batchMigration.includes('fr_delivery_partner_portal_my_batch')&&batchMigration.includes('to authenticated')],
 ['Food, Parcel and Cycle courier acceptance enforce batch capacity',['fr_delivery_partner_accept_food','fr_driver_accept_parcel','fr_cycle_delivery_accept_order'].every(name=>batchMigration.includes(name)&&batchMigration.includes('fr_delivery_partner_assert_batch_capacity'))],
 ['portal renders live 10-order batch progress',html.includes('fr_delivery_partner_portal_my_batch')&&html.includes('partnerBatchStatus')],
 ['portal delivery active count excludes ride assignments',html.includes('activeDeliveries=deliveries.filter')&&html.includes('activeRides=trips.filter')&&html.includes('delivery batch only')],
 ['portal exposes individual Parcel/Cycle/Shop/Food feed errors',html.includes("['Parcel',parcelResult.error]")&&html.includes("['Cycle Delivery',cycleResult.error]")&&html.includes("['Shop / Friend Mart offers',shopResult.error]")&&html.includes("['Food Delivery',foodResult.error]")],
 ['portal warns when dispatch feed results are incomplete',html.includes('available jobs may be incomplete')],
 ['Goods feed uses a server-side approved-partner RPC',html.includes("client.rpc('fr_delivery_partner_list_available_goods')")&&goodsMigration.includes('create or replace function public.fr_delivery_partner_list_available_goods()')],
 ['Goods offer summary hides sender and receiver personal details',goodsMigration.includes('returns table(id uuid,tracking_id text,weight_kg numeric,created_at timestamptz)')&&!goodsMigration.includes('returns table(id uuid,tracking_id text,sender_name')],
 ['Goods acceptance is atomic and batch-limited',goodsMigration.includes('perform public.fr_delivery_partner_assert_batch_capacity(v_uid)')&&goodsMigration.includes("where id=p_goods_id and status='requested' and driver_id is null")],
 ['Goods orders count toward completed and active ten-order batches',goodsMigration.includes('public.fr_goods_orders g')&&goodsMigration.includes("g.status,''))='delivered'")],
 ['Goods status transitions require COD collection before dispatch',goodsMigration.includes('Confirm cash-on-delivery payment collection before dispatch')&&goodsMigration.includes('payment_collected=true')],
 ['Goods RPCs deny anonymous execution',goodsMigration.includes('revoke all on function public.fr_driver_accept_goods(uuid) from public,anon')&&goodsMigration.includes('grant execute on function public.fr_driver_accept_goods(uuid) to authenticated')]
];
for(const [name,ok] of tests){assert.ok(ok,'Delivery partner regression failed: '+name);console.log('PASS '+name)}
console.log('Delivery Partner Portal static regression: '+tests.length+'/'+tests.length+' PASS');
