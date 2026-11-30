const fs=require('node:fs');const assert=require('node:assert/strict');
const app=fs.readFileSync('index.html','utf8');
// RRS guest client and RPC payload regression coverage.
// Home page must expose ERS/RRS directly; a hidden hamburger-menu-only option is insufficient.
assert.ok(app.includes('onclick="menuGo(\'rideStation\');frStationRefresh()"'),'Home page must provide a direct ERS/RRS Station shortcut');
assert.ok(app.includes('<b>ERS / RRS Station</b>'),'Home shortcut label must clearly identify ERS/RRS');

assert.ok(app.includes('const frRrsGuestSb=window.supabase.createClient(\'https://pqsangtvietawkfgpgfu.supabase.co\',\'sb_publishable_tFvhxu087vPefh3gdJ-fuQ_Q-iMHlAo\',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});'),'Dedicated guest Supabase client must use QA endpoint with isolated auth.');
assert.ok(app.includes("frRrsGuestSb.rpc('fr_station_post_rrs_guest',{p_name:name,p_phone:phone,p_vehicle:vehicle,p_from:f,p_to:t,p_fare:fare,p_passengers:passengers,p_departure_at:new Date(depart).toISOString(),p_photo_data:frRRSCompressedPhotoData})"),'RRS guest post RPC payload must include departure, passengers, and compressed photo.');
assert.ok(app.includes('RRS guest connection is not ready'),'RRS connection readiness error must remain clear.');
const post=fs.readFileSync('supabase/migrations/202611260007_fr_ers_rrs_station_guest_post.sql','utf8');
const booking=fs.readFileSync('supabase/migrations/202611260008_fr_ers_rrs_station_booking_cash.sql','utf8');
for(const s of ['frStationType(\'ers\')','frStationType(\'rrs\')','frStationView(\'live\')','frStationView(\'post\')','frStationView(\'bookings\')','frStationPostERS()','frStationPostRRS()','frStationBook(this.dataset.ride)','frStationMyBookings()','CASH ONLY','Guest Driver','Registered Driver'])assert.ok(app.includes(s),'UI feature missing: '+s);
for(const s of ['fr_station_rides','ride_kind text not null check (ride_kind in (\'ERS\',\'RRS\'))','payment_method text not null default \'cash\' check(payment_method=\'cash\')','fr_station_post_ers','approved','fr_station_post_rrs_guest','10-digit mobile'])assert.ok(post.includes(s)||app.includes(s),'Posting migration/UI assertion missing: '+s);
assert.ok(post.includes('to anon,authenticated'),'Guest RRS posting should allow anon API');
assert.ok(post.includes('revoke insert,update,delete on public.fr_station_rides from anon,authenticated'),'Direct table mutation blocked');
for(const s of ['fr_station_ride_bookings','fr_station_book_ride','fr_station_my_bookings','payment_method text not null default \'cash\' check(payment_method=\'cash\')','Customer login required','Cannot book your own ride','seat has already been requested'])assert.ok(booking.includes(s),'Cash booking migration assertion missing: '+s);
assert.ok(app.includes('fr_station_book_ride')&&app.includes('fr_station_my_bookings'),'Booking RPC UI wiring missing');
console.log('ERS/RRS station UI, guest posting, cash-only booking static checks PASS');
const capacity=fs.readFileSync('supabase/migrations/202611260010_fr_station_passenger_capacity.sql','utf8');
const multi=fs.readFileSync('supabase/migrations/202611260011_fr_station_multi_passenger_booking.sql','utf8');
for(const x of ['passenger_capacity integer not null default 1','passengers_booked integer not null default 0','passengers_remaining','passengers_booked=passengers_booked+1','for update','No passenger seats left'])assert.ok(capacity.includes(x),'Capacity regression check missing: '+x);
for(const x of ['p_passengers integer default 1','passenger_count integer not null default 1','passenger_count between 1 and 10','passengers_booked+p_passengers','Only % passenger seats remaining','fr_station_book_ride(uuid,integer)','passenger_count'])assert.ok(multi.includes(x),'Multi-passenger booking regression check missing: '+x);
for(const x of ["prompt('How many passenger seats do you want to book? (","p_passengers:seats","<b>Passengers:</b>","passengers_remaining","passenger_capacity","Book Seat","Book '+seats+' passenger seat(s)? Payment is CASH ONLY."])assert.ok(app.includes(x),'Booking quantity UI check missing: '+x);
assert.ok(app.includes("alert(seats+' seat(s) booked. CASH ONLY.')"),'Successful multi-seat booking confirmation missing');
assert.ok(app.includes("frStationMyBookings")&&app.includes("Booking confirmed • CASH ONLY"),'Booking list CASH-only confirmation missing');
console.log('ERS/RRS capacity and multi-passenger quantity regression checks PASS');

const cancel=fs.readFileSync('supabase/migrations/202611260012_fr_station_booking_cancel_restore_seats.sql','utf8');
for(const x of ['fr_station_cancel_booking','Booking not found or not yours','Booking is not cancellable','for update','greatest(0,passengers_booked-v_booking.passenger_count)','status=\'cancelled\''])assert.ok(cancel.includes(x),'Cancellation seat restoration regression check missing: '+x);
for(const x of ['frStationCancelBooking','fr_station_cancel_booking','Cancel Booking / Restore Seats'])assert.ok(app.includes(x),'Cancel UI assertion missing: '+x);
console.log('ERS/RRS cancellation, ownership, double-cancel guard and seat restoration static checks PASS');

const x2Migration=fs.readFileSync('supabase/migrations/202611270001_fr_x2_rrs_passenger_capacity_rpc_fix.sql','utf8');
assert.ok(app.includes('async function frStationPostRRS(){'),'X2 RRS post handler must be async for awaited RPC');
assert.ok(app.includes('p_passengers:passengers'),'RRS UI must pass passenger capacity to RPC');
for(const x of ['add column if not exists passenger_capacity integer','p_passengers integer default 1','p_passengers not between 1 and 10','passenger_capacity'])assert.ok(x2Migration.includes(x),'X2 RRS capacity migration assertion missing: '+x);
console.log('Project X2 RRS async handler and passenger-capacity RPC contract checks PASS');

const x2Photo=fs.readFileSync('supabase/migrations/202611270002_project_x2_ers_rrs_departure_photo.sql','utf8');
for(const x of ['frRRSCompressedPhotoData','frCompressRRSPhoto(event)','frRrsCompressPhoto','blob.size<=1048576','p_photo_data:frRRSCompressedPhotoData'])assert.ok(app.includes(x),'X2 photo UI assertion missing: '+x);
for(const x of ['driver_photo_data text','p_photo_data text','p_photo_data !~ \'^data:image/jpeg;base64,\'','v_photo_bytes>1048576','p_departure_at timestamptz','p_departure_at<=now()'])assert.ok(x2Photo.includes(x),'X2 photo/departure migration assertion missing: '+x);
assert.ok(app.includes('frRrsDepartAt'),'RRS departure UI field missing');
assert.ok(app.includes('async function frStationPostRRS()'),'RRS post handler async');
console.log('Project X2 RRS photo upload, <=1 MB compression, photo payload and future departure static checks PASS');


// Project X2.1: current guest RRS contract (photo + future departure) must stay aligned.
const x2GuestRrsMigration=fs.readFileSync('supabase/migrations/202611270002_project_x2_ers_rrs_departure_photo.sql','utf8');
const guestRrsUi=app.slice(app.indexOf('async function frStationPostRRS(){'),app.indexOf('function fr13dCard',app.indexOf('async function frStationPostRRS(){')));
assert.ok(guestRrsUi.includes("frRrsGuestSb.rpc('fr_station_post_rrs_guest'"),'Guest RRS UI must call guest RPC');
for(const x of ['p_name:name','p_phone:phone','p_vehicle:vehicle','p_from:f','p_to:t','p_fare:fare','p_passengers:passengers','p_departure_at:new Date(depart).toISOString()','p_photo_data:frRRSCompressedPhotoData'])
 assert.ok(guestRrsUi.includes(x),'Guest RRS payload contract missing: '+x);
assert.ok(x2GuestRrsMigration.includes('p_departure_at timestamptz,p_photo_data text'),'Guest RRS migration must include departure and photo arguments');
assert.ok(x2GuestRrsMigration.includes("p_photo_data !~ '^data:image/jpeg;base64,'"),'Guest RRS RPC must require JPEG data URI');
assert.ok(x2GuestRrsMigration.includes('v_photo_bytes>1048576'),'Guest RRS RPC must enforce <=1 MB compressed photo');
assert.ok(x2GuestRrsMigration.includes('p_departure_at<=now()'),'Guest RRS RPC must reject past departure times');
assert.ok(x2GuestRrsMigration.includes('to anon,authenticated'),'Guest RRS posting RPC must be callable without account');
console.log('Project X2.1 guest RRS photo/departure 9-argument UI↔RPC contract regression checks PASS');

// Project X2.1 guest QR/payment safety: until server-side verification is wired,
// the accountless RRS flow must not claim a QR unlock or verified payment.
const guestRrsSafety=guestRrsUi;
assert.ok(guestRrsSafety.includes('CASH ONLY'),'Guest RRS posting must clearly remain cash-only until verified QR payment is implemented');
assert.ok(!guestRrsSafety.includes('QR unlocked')&&!guestRrsSafety.includes('Payment verified'),'Guest RRS post handler must not claim payment verification or QR unlock');
assert.ok(!guestRrsSafety.includes('swift')&&!app.toLowerCase().includes('swift account'),'X2.1 guest RRS flow must not introduce Swift/account dependency');
const guestPaymentUi=app.slice(app.indexOf('frPlatformPaymentLinkOpen'),app.indexOf('function frUpdateRidePlatformEstimate'));
assert.ok(guestPaymentUi.includes('server-verified fee confirmation')||app.includes('server-verified fee confirmation'),'Platform payment UI must disclose that server verification is still pending');
console.log('Project X2.1 guest RRS payment/QR unlock safety and no-Swift contract checks PASS');

// Project X2.1-A: booking RPC frontend payload must match the QA multi-passenger signature.
const stationBookUi=app.slice(app.indexOf('async function frStationBook(id){'),app.indexOf('async function frStationCancelBooking',app.indexOf('async function frStationBook(id){')));
assert.ok(stationBookUi.includes("sb.rpc('fr_station_book_ride',{p_ride_id:id,p_passengers:seats}"),'Station booking UI must send both named RPC parameters');
const stationMultiMigration=fs.readFileSync('supabase/migrations/202611260011_fr_station_multi_passenger_booking.sql','utf8');
assert.ok(stationMultiMigration.includes('fr_station_book_ride(p_ride_id uuid,p_passengers integer default 1)'), 'QA multi-passenger migration must expose the matching UUID+integer signature');
assert.ok(stationMultiMigration.includes('grant execute on function public.fr_station_book_ride(uuid,integer) to authenticated'),'Station multi-seat booking RPC must be authenticated-only');
console.log('Project X2.1-A station booking frontend payload ↔ QA RPC signature and auth contract PASS');
assert.ok(app.includes("Please complete/fix: "), 'Guest RRS post validation must list exactly which fields need correction');
assert.ok(app.includes("missing.push('future departure time')"), 'Guest RRS validation must reject invalid/non-future departure and identify it');
console.log('Project X2.1 RRS exact missing-field and future-time validation checks PASS');
const stationCancelMigration=fs.readFileSync('supabase/migrations/202611290014_fr_station_cancel_restore_multi_seats.sql','utf8');
assert.ok(stationCancelMigration.includes('passengers_booked-v_booking.passenger_count'), 'Cancellation must restore all seats from a multi-passenger booking');
assert.ok(stationCancelMigration.includes("status='cancelled'"), 'Cancellation must mark booking cancelled');
assert.ok(stationCancelMigration.includes('grant execute on function public.fr_station_cancel_booking(uuid) to authenticated'), 'Cancellation RPC must be authenticated-only');
console.log('Project X2.1-A multi-passenger cancellation seat restoration QA PASS');
const stationRuntimeSql=fs.readFileSync('qa/sql/project_x2_1a_station_booking_runtime_checks.sql','utf8');
assert.ok(stationRuntimeSql.includes('over-capacity booking allowed'), 'Runtime SQL must check over-capacity rejection');
assert.ok(stationRuntimeSql.includes('duplicate passenger booking allowed'), 'Runtime SQL must check duplicate rejection');
assert.ok(stationRuntimeSql.includes('driver self-booking allowed'), 'Runtime SQL must check self-booking rejection');
assert.ok(stationRuntimeSql.includes('full ride reopening'), 'Runtime SQL must check reopening after cancellation');
console.log('Project X2.1-A reproducible rollback runtime-check SQL coverage PASS');
const stationBookingUi=app.slice(app.indexOf('async function frStationBook(id){'),app.indexOf('async function frStationCancelBooking',app.indexOf('async function frStationBook(id){')));
assert.ok(stationBookingUi.includes("seats===1"), 'Legacy RPC fallback must be restricted to single-seat booking');
assert.ok(stationBookingUi.includes("seats>1"), 'Legacy RPC mismatch must clearly reject multi-seat booking');
assert.ok(stationBookingUi.includes("sb.rpc('fr_station_book_ride',{p_ride_id:id})"), 'Compatibility fallback must use legacy one-argument RPC payload');
console.log('Project X2.1-A legacy RPC single-seat compatibility safety PASS');
