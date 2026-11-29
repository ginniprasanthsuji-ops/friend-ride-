const fs=require('node:fs');const assert=require('node:assert/strict');
const app=fs.readFileSync('index.html','utf8');
const privacy=fs.readFileSync('supabase/migrations/202611260009_fr_station_live_public_privacy.sql','utf8');
const photo=fs.readFileSync('supabase/migrations/202611270002_project_x2_ers_rrs_departure_photo.sql','utf8');
const compat=fs.readFileSync('supabase/migrations/202611280001_project_x2_rrs_photo_rpc_compatibility.sql','utf8');

// Public LIVE rows must not expose guest driver photo payloads or phone numbers.
const liveView=photo.slice(photo.indexOf('create or replace view public.fr_station_live_rides_public'),photo.indexOf('grant select on public.fr_station_live_rides_public'));
assert.ok(liveView.includes('departure_at'),'Public LIVE view should include departure time');
assert.ok(!liveView.includes('driver_photo_data'),'Public LIVE view must exclude guest photo payload');
assert.ok(!liveView.includes('driver_phone'),'Public LIVE view must exclude driver phone');
assert.ok(privacy.includes('revoke all on public.fr_station_rides from anon,authenticated'),'Base table must not be directly readable by anon/authenticated');
assert.ok(privacy.includes('case when b.status=\'confirmed\' then r.driver_phone else null end'),'Booking contact is revealed only for confirmed bookings');

// Booking RPC must gate RRS photo payload to confirmed bookings.
const bookingFn=photo.slice(photo.indexOf('create function public.fr_station_my_bookings()'),photo.indexOf('revoke all on function public.fr_station_post_ers'));
assert.ok(bookingFn.includes("case when b.status='confirmed' and r.ride_kind='RRS' then r.driver_photo_data else null end"),'Photo payload must only be returned to confirmed RRS booking records');

// Accountless RRS posting is intentionally available but must validate photo and departure.
for(const source of [photo,compat]){
 assert.ok(source.includes("p_photo_data !~ '^data:image/jpeg;base64,'"),'Guest RPC must require JPEG data URI');
 assert.ok(source.includes('v_photo_bytes>1048576'),'Guest RPC must enforce 1 MB photo cap');
 assert.ok(source.includes('p_departure_at<=now()'),'Guest RPC must reject past departures');
 assert.ok(source.includes('to anon,authenticated'),'Guest RPC remains accountless by explicit grant');
}
const guestUi=app.slice(app.indexOf('async function frStationPostRRS(){'),app.indexOf('function fr13dCard',app.indexOf('async function frStationPostRRS(){')));
assert.ok(guestUi.includes('fr_station_post_rrs_guest'),'Frontend must call guest RRS RPC');
assert.ok(guestUi.includes('p_photo_data:frRRSCompressedPhotoData'),'Frontend sends compressed photo payload');
assert.ok(guestUi.includes('CASH ONLY'),'Guest RRS flow remains cash-only while QR payment verification is pending');
console.log('Project X2.1A RRS guest-photo privacy and confirmed-booking exposure static QA PASS');
