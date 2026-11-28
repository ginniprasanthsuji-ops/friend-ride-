# Project X2.1-A Priority 4 — Home UI Text/Encoding Audit

Date: 2026-11-28
Branch: `yt-test-1-to-15`
Audited snapshot: `index.html` at commit `3273298c46130ace76264706aee27c6a176dcbc1`

## Findings

A source-level scan found apparent mojibake/corrupted UTF-8 sequences in the home/app UI. The scan flagged 84 occurrences using a heuristic pattern; this is an approximate count, not a validated count of every damaged string.

Examples include:
- Telugu text in Bill Payments, driver discovery, restaurant/menu, store, and customer-photo areas.
- Broken emoji labels in menu and dashboard tiles.
- Encoding artifacts in loading/status text (e.g. ellipsis and emoji).

The most visible affected areas in the inspected snapshot include Bill Payments, Find Drivers, Restaurant/Menu, customer/driver photo text, approval/loading states, station rides, and menu/dashboard labels.

## Priority 4 remediation plan

1. Fix UTF-8/Unicode corrupted Telugu strings and emoji labels in small, reviewed batches.
2. Keep the document charset UTF-8 and avoid re-encoding already-correct Unicode.
3. Replace damaged strings with readable Telugu/English copy only after identifying the intended wording from context.
4. Add a regression test for suspicious mojibake markers, but use an allowlist for any intentional encoded/legacy text to avoid false positives.
5. Verify rendering in mobile PWA and desktop, including buttons and navigation; static source review alone does not prove UI rendering.

## Safety / scope

- Audit only; no broad automated replacement performed.
- No database migrations or payment changes.
- Main and Production untouched.
- This report does not claim tests, deployment, or functional fixes passed.
