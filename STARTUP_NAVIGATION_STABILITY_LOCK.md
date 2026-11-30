# FRIEND RIDE — Startup & Navigation Stability Lock

Status: **LOCKED REQUIREMENTS**  
Target branch: **main**  
Scope: app startup, dashboard selection, Continue buttons, login/session handoff, navigation, loading/error recovery.

## Non-regression requirements
1. On fresh launch, the welcome/dashboard-selection screen must render without an uncaught JavaScript error.
2. Customer, Driver, Partner, and Admin Continue buttons must each be clickable and invoke the correct navigation action.
3. A click must produce visible progress or navigation within 2 seconds. If a network/auth request is pending, show an explicit loading state; never silently remain on the same screen.
4. Auth/session initialization must not block dashboard selection. If auth is required, route to the correct login/OTP screen with a recoverable error and Retry.
5. Prevent duplicate taps while an action is in progress; re-enable controls on recoverable failure.
6. A visible or invisible overlay must not intercept dashboard card/button interactions.
7. On errors, show a user-readable message and Retry; do not leave an indefinite spinner or dead screen.
8. Service-worker/cache versioning must ensure users can obtain the current app build. On update, provide a safe refresh/reload path.
9. Navigation state must be recoverable after refresh/back navigation; do not rely only on transient in-memory state.
10. No release/deployment is considered verified until all four dashboard flows pass on mobile viewport and a fresh session.

## Required regression checks before release
- Fresh load: dashboard selector appears.
- Tap Customer Continue -> expected customer login/home flow.
- Tap Driver Continue -> expected driver auth/dashboard flow.
- Tap Partner Continue -> expected partner auth/dashboard flow.
- Tap Admin Continue -> expected admin auth/dashboard flow (authorization must still be enforced).
- Repeat each flow after refresh and with network/auth failure simulated.
- Verify no console errors, no dead click, no infinite loading, and no overlay click interception.
- Verify app build/version and service-worker update behavior.

## Lock rule
Any change to startup, dashboard cards, navigation, authentication/session initialization, global overlays, or service-worker/cache must run these checks. A failing check blocks release/deployment. Do not mark this lock as satisfied until actual code-level fixes and test results are recorded.

## Current observed incident
Mobile screenshot shows the dashboard-selection screen with Customer, Driver, Partner, and Admin cards, but tapping Continue reportedly leaves the user on the same screen. This incident is **OPEN** pending inspection of the live index.html/code and verified regression results.
