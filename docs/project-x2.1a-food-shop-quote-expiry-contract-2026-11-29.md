# Project X2.1A Food/Shop quote-expiry QA contract

Branch: `yt-test-1-to-15` (Y Tango). Draft migration is not applied.

The quote-acceptance RPC contract now has a static regression test:
- Authentication required.
- Customer must own the order.
- Row lock (`FOR UPDATE`) during acceptance.
- Quote must be in `quoted` state with total present.
- Expired quote rejected when `quote_expires_at` is set and <= now().
- State changes to `customer_quote_accepted` only after checks.
- Execute revoked from PUBLIC/anon and granted to authenticated.

Frontend RPC and warning that payment is pending independent verification are checked too.

Important limitation: null expiry currently passes the SQL expiry check (only non-null expiry is compared). QA must confirm whether quotes are required to always have expiry. Runtime SQL/browser tests are pending; draft remains review-only.
