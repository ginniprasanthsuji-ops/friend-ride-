# Registration Form Opening Fix — QA

Branch: `qa/unified-friendride-2-1-dashboard-workflows-2026-11-30`
Commit: `422ae9e56a58bd710746a58fedcc15ba73137133`

## Root cause confirmed
The HTML registration form uses `id="registerForm"`, but `openAuth()` looked up `registrationForm` (a non-existent ID). The UI title could change to “New Registration”, and the login form could hide, while the actual registration form element was never shown. This explains the popup/title without the selected registration form opening.

## Fix applied
- Corrected selector to `registerForm`.
- Registration mode explicitly hides login and shows registration form.
- Login mode explicitly shows login and hides registration form.
- Added class toggles alongside display styles to handle hide-class visibility consistently.
- Scope: isolated QA branch only; Main/Production unchanged.
- OTP/auth implementation itself was not modified; this is modal/form visibility routing only.

## Verification
- Source selector verified against actual HTML ID.
- Fetch of committed QA branch confirmed the selector correction.
- No live registration/OTP transaction test was performed; that would require a test mobile number/OTP and runtime browser session.
