# Project X2 Parcel request submission QA — 2026-11-28

Branch: `yt-test-1-to-15`.

## Source verified
- Required parcel fields are checked before RPC.
- Sender and receiver mobile values are digit-normalized and validated as 10 digits.
- Customer role/login is required.
- Weight is bounded to >0 and <=100 kg (UI input step/min and server constraint).
- Submit button is disabled during the request and restored in finally.
- UI awaits `fr_customer_create_parcel_request`, validates returned parcel ID/tracking ID, then refreshes tracking and navigates.
- Regression checks added for these source contracts.

## Remaining risks
- Parcel creation RPC has no request idempotency key; a network retry after the backend inserted a row but before the client received response can create duplicate parcel requests. Backend request-key/idempotency design is needed before real-order release.
- Driver acceptance, payment collection, OTP issuance, delivered/completed transitions are not implemented in this migration. Current Parcel migration is customer persistence/list/cancel only.
- No authenticated runtime/device test performed.
- No migration applied or backend changed in this continuation.


## User-confirmed Project X2 checkpoint
User states Project X2 was already at 80%; this continuation resumes from 80%, not the earlier 63% estimate.

## Continuation review
- Branch head inspected: `2c8825f723bd9da5a453b666ba4bba109037203f`.
- CI for that head: button audit #305, Playwright #301, Pages build/deploy #676 all passed.
- Parcel form has required-field validation, 10-digit normalized phone checks, customer-role gate, weight bounds, in-flight button disabling, RPC response tracking-id validation, tracking refresh, and error handling.
- Remaining risk: no server-side request idempotency key for parcel create. A retry after ambiguous response can duplicate the request. Driver acceptance, payment, OTP and delivery/completion lifecycle remain unimplemented/unverified.
- Food/Shop QA schema is absent from the inspected QA backend; migration drafts remain unapplied. Do not redirect app endpoint or apply migrations without confirming intended QA target and migration safety.


## Continued review — 2026-11-28 (80% checkpoint)
- Latest branch head: `1af026da90d5ca68b8ee47314a16a37bfa014c8f`.
- Button/JavaScript Audit #307 and Playwright Regression & E2E #303 passed on this head. Pages deployment #678 was still in progress at this review.
- Parcel idempotency remains unresolved: the current create RPC accepts no client request key, so client retries can create duplicate rows after an ambiguous network result. Do not patch the UI to pass a key until a matching server RPC contract/migration is reviewed and QA database target is confirmed.
- Food/Shop draft review: request-key draft 012 adds a unique customer/request-key index and serializes same-key retries using a transaction advisory lock, then wraps the existing order RPC. Review still required for schema compatibility and canonical payload fingerprinting before apply.
- Payment-claim draft 013 correctly distinguishes customer-claimed and partner-confirmed states and explicitly does not mark payment verified. The partner confirmation must not be treated as payment verification or unlock fulfillment. Draft 014 is a UI-signature compatibility wrapper, but it depends on draft 013 and remains unapplied.
- No Supabase migrations applied, no production endpoint changes, and no authenticated live order/parcel workflow executed in this continuation.
- Project X2 remains at the user-confirmed 80% checkpoint; these audit findings do not justify increasing the percentage yet.


## CI evidence after Parcel idempotency draft contract was integrated
- Playwright Regression & E2E #307 on commit `25e2201c`: all main test steps completed successfully, including Project X2 transfer static QA, ERS/RRS UI static QA, Phase 13D cash-only static QA, and Playwright E2E/regression. Workflow cleanup was still running when inspected.
- Button/JavaScript Audit #311 on `25e2201c`: passed.
- Pages deployment #682: waiting at inspection time; not yet reported as successful.
- Parcel idempotency SQL remains draft-only. The UI still calls the existing RPC; no Supabase changes or runtime workflow tests have been performed.
