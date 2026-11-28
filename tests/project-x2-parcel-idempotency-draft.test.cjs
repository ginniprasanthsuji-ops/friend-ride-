// Project X2 Parcel idempotency draft contract checks (migration intentionally unapplied).
const parcelIdempotencyDraft=fs.readFileSync('supabase/migrations/202611280001_project_x2_parcel_idempotency_draft.sql','utf8');
for(const marker of ['request_key uuid','request_payload_fingerprint text','fr_parcel_requests_customer_request_key_uq','fr_customer_create_parcel_request_v2','p_request_key uuid','pg_advisory_xact_lock','hashtextextended','v_saved_fingerprint is distinct from v_fingerprint','Request key already used with different parcel details','fr_customer_create_parcel_request(','revoke all on function public.fr_customer_create_parcel_request_v2','grant execute on function public.fr_customer_create_parcel_request_v2'])
 assert.ok(parcelIdempotencyDraft.includes(marker),'Parcel idempotency draft contract missing: '+marker);
assert.ok(parcelIdempotencyDraft.includes('where customer_id=v_customer and request_key=p_request_key'),'Parcel retry lookup must be scoped to authenticated customer and request key');
console.log('YT Project X2 Parcel server-side idempotency draft contract PASS');
