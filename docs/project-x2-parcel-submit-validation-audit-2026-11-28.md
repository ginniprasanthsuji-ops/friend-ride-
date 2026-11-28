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
