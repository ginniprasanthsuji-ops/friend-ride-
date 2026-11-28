# Project X2.1A Parcel V2 runtime verification matrix

Branch: `yt-test-1-to-15`. Static source review only. No QA DB writes.

## V2 contract currently statically covered
- Authenticated customer identity derived from `auth.uid()`; anonymous requests fail.
- Request key required; customer/key uniqueness index.
- Fingerprint covers sender name/phone, pickup address, receiver name/phone, delivery address, description and weight.
- Per-customer/key advisory transaction lock is acquired before retry lookup.
- Matching retry returns the original parcel ID, tracking ID and status.
- Payload mismatch under the same key is rejected.
- Metadata update is scoped to authenticated customer and original parcel ID.
- Legacy create RPC is delegated within the same transaction wrapper.

## QA runtime matrix — pending migration approval and application
1. Valid first create: exactly one parcel row, generated tracking ID.
2. Identical retry: returns original ID/tracking/status; no second row.
3. Same key, changed address: rejected; row count remains one.
4. Same key, changed item description: rejected.
5. Same key, changed weight: rejected.
6. Same key, changed phone field: rejected.
7. Concurrent same-key/same-payload calls: one parcel row; both callers get same identifiers.
8. Concurrent same-key/different-payload calls: one accepted payload; conflicting call rejected.
9. Anonymous call: denied.
10. Customer A attempts lookup/retry of Customer B's key: no data disclosure.
11. Legacy requests with null key remain allowed by partial unique index.
12. Error in legacy create RPC rolls back V2 metadata/parcel creation.

## Integration gate
Frontend should not switch to V2 until migration is explicitly approved, applied to QA only, and the matrix above is executed. Production/Main must remain untouched.
