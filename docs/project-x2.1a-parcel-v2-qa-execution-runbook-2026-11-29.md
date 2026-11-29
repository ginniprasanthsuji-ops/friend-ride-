# Project X2.1A Parcel V2 QA execution runbook

## Execution status update (2026-11-29)

- Static contract and security checks: **PASS** on the Y Tango CI run at commit `1eafb3d`.
- Parcel V2 draft migration: **NOT APPLIED** (review-only; approval gate remains).
- Runtime matrix P2V2-01 through P2V2-12: **NOT RUN** because the dedicated QA project and explicit migration approval are not confirmed in this work session.
- Frontend: remains on legacy parcel-create RPC; no activation change made.
- Main/Production: untouched.


Target branch: `yt-test-1-to-15` (Y Tango)
Scope: QA environment only. This document does not authorize migration application, production access, or frontend activation.

## Hard safety gates
- Confirm the Supabase project is the dedicated QA project; record project ref and environment label in the QA log.
- Never run this matrix against Main/Production.
- Migration `202611280001_project_x2_parcel_idempotency_draft.sql` remains review-only until explicit approval.
- Keep the frontend on the legacy parcel-create RPC while runtime verification is pending.
- Use synthetic test identities and non-real contact details.

## Pre-flight
1. Confirm the branch and commit being tested are `yt-test-1-to-15`.
2. Confirm migration dependencies and the legacy RPC exist in the QA database.
3. Inspect the migration in a review; do not execute it until approved.
4. Prepare two isolated test customers (A and B) and capture their QA user IDs.
5. Confirm the QA database has no real customer data in the parcel tables.
6. Record baseline row counts for the parcel table and V2 metadata table, if present.

## Runtime cases and expected results
| Case | Action | Expected |
|---|---|---|
| P2V2-01 | Customer A creates a parcel with a fresh request key | One parcel and one matching metadata record; tracking ID returned |
| P2V2-02 | A repeats the exact request with the same key | Original parcel/tracking/status returned; row counts unchanged |
| P2V2-03 | A reuses the key but changes address | Reject; no new row |
| P2V2-04 | A reuses the key but changes description | Reject; no new row |
| P2V2-05 | A reuses the key but changes weight | Reject; no new row |
| P2V2-06 | A reuses the key but changes sender/receiver phone | Reject; no new row |
| P2V2-07 | Two concurrent identical requests from A with the same key | Both return the same parcel ID; exactly one row |
| P2V2-08 | Two concurrent conflicting payloads from A using the same key | One payload accepted; conflicting request rejected; one row |
| P2V2-09 | Anonymous request | Denied; no row |
| P2V2-10 | A attempts to access B's request key/parcel | No cross-customer data disclosed; denied or empty result |
| P2V2-11 | Legacy create with null request key | Existing legacy behavior remains valid |
| P2V2-12 | Simulate legacy RPC failure within wrapper | Transaction rollback; no orphan V2 metadata/parcel row |

## Evidence to capture
- QA project/environment identifier (never secrets)
- Tested commit SHA and migration checksum
- Case ID, timestamp, test customer IDs (synthetic), RPC result/error
- Before/after row counts and returned parcel/tracking identifiers
- Screenshots or sanitized logs for concurrency and cross-customer tests

## Release decision
- All 12 cases must pass in QA.
- No unresolved security/privacy failures.
- Migration review and QA application must be explicitly approved.
- Frontend V2 activation is a separate change with its own CI gate.
- Main and Production remain untouched.
