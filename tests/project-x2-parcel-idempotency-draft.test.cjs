const fs=require('node:fs');
const assert=require('node:assert/strict');
// Project X2 Parcel idempotency draft contract checks (migration intentionally unapplied).
const parcelIdempotencyDraft=fs.readFileSync('supabase/migrations/202611280001_project_x2_parcel_idempotency_draft.sql','utf8');
for(const marker of ['request_key uuid','request_payload_fingerprint text','fr_parcel_requests_customer_request_key_uq','fr_customer_create_parcel_request_v2','p_request_key uuid','pg_advisory_xact_lock','hashtextextended','v_saved_fingerprint is distinct from v_fingerprint','Request key already used with different parcel details','fr_customer_create_parcel_request(','revoke all on function public.fr_customer_create_parcel_request_v2','grant execute on function public.fr_customer_create_parcel_request_v2'])
 assert.ok(parcelIdempotencyDraft.includes(marker),'Parcel idempotency draft contract missing: '+marker);
assert.ok(parcelIdempotencyDraft.includes('where customer_id=v_customer and request_key=p_request_key'),'Parcel retry lookup must be scoped to authenticated customer and request key');
console.log('YT Project X2 Parcel server-side idempotency draft contract PASS');
// X2.1 hardening: verify the idempotency draft fingerprints every request field,
// serializes same-customer/key retries, and returns the saved row on identical retry.
const fingerprintStart=parcelIdempotencyDraft.indexOf('v_fingerprint:=jsonb_build_object(');
const fingerprintEnd=parcelIdempotencyDraft.indexOf(')::text;',fingerprintStart);
assert.ok(fingerprintStart>=0&&fingerprintEnd>fingerprintStart,'Parcel request fingerprint must be explicitly constructed');
const fingerprintBlock=parcelIdempotencyDraft.slice(fingerprintStart,fingerprintEnd);
for(const field of ['sender_name','sender_phone','pickup_address','receiver_name','receiver_phone','delivery_address','description','weight_kg'])
 assert.ok(fingerprintBlock.includes(field),'Parcel fingerprint must include request field: '+field);
const lockIndex=parcelIdempotencyDraft.indexOf('perform pg_advisory_xact_lock');
const lookupIndex=parcelIdempotencyDraft.indexOf('from public.fr_parcel_requests where customer_id=v_customer and request_key=p_request_key');
assert.ok(lockIndex>=0&&lookupIndex>lockIndex,'Parcel request-key lock must be acquired before retry lookup');
assert.ok(parcelIdempotencyDraft.includes('return query select v_existing,v_tracking,v_status; return;'),'Identical retry must return the original parcel/tracking/status');
assert.ok(parcelIdempotencyDraft.includes('where id=v_existing and customer_id=v_customer'),'Idempotency metadata update must remain owner-scoped');
assert.ok(parcelIdempotencyDraft.includes('where request_key is not null'),'Unique request-key index must exclude legacy null keys');
console.log('YT Project X2.1 Parcel idempotency field coverage, locking, and replay-return checks PASS');

// X2.1A security boundary: the RPC must fail closed for anonymous callers, derive owner from auth.uid(), and use a fixed empty search_path.
for(const securityMarker of ["language plpgsql security definer set search_path='' as $$","v_customer uuid:=auth.uid()","if v_customer is null then raise exception 'Authentication required'; end if;","if p_request_key is null then raise exception 'Request key required'; end if;","revoke all on function public.fr_customer_create_parcel_request_v2(text,text,text,text,text,text,text,numeric,uuid) from public,anon;","grant execute on function public.fr_customer_create_parcel_request_v2(text,text,text,text,text,text,text,numeric,uuid) to authenticated;"])
 assert.ok(parcelIdempotencyDraft.includes(securityMarker),'Parcel V2 security boundary missing: '+securityMarker);
assert.ok(!parcelIdempotencyDraft.includes('grant execute on function public.fr_customer_create_parcel_request_v2')||parcelIdempotencyDraft.includes('to authenticated'),'Parcel V2 execute permission must be authenticated-only');
console.log('YT Project X2.1A Parcel V2 authentication/privilege/search_path static security checks PASS');
