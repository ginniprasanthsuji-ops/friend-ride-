# Unified Front-End 2.1 — Campaign Manager Prototype
## Scope
Adds a separate Admin Campaign Manager prototype with title/message/link, audience preview, local demo draft history, public-send disabled, and hourly toggle disabled.
## Safety and status
- No FCM calls or notifications are sent by this page.
- No database migration or scheduler is applied.
- Send/hourly are disabled until admin authorization, user consent/preferences, opt-out/quiet-hours, token audience targeting, backend queue, retry/deduplication, and logs are reviewed and implemented.
- This is not a security boundary; access must be enforced server-side.
## Existing push behavior
Treat FCM registration, background delivery, permission flows, and existing notification UI as locked and untouched.
