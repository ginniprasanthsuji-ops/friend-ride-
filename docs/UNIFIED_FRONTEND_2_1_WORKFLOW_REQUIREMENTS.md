# FRIEND RIDE Unified Frontend 2.1 — Workflow Requirements (QA branch only)

Repository: ginniprasanthsuji-ops/friend-ride-
Target branch: yt-test-1-to-15
Production/Main: MUST remain untouched
Database migrations: require explicit user approval
Background push notifications: LOCKED; preserve FCM registration, permission, token handling, background delivery handlers, and current notification UI.

## Vidyalaya
Create three role-separated dashboards:
- Teacher Desk: assigned classes/students, homework/assignment creation, submissions review, checklist, feedback/progress, and parent messages/complaints/checkups inbox.
- Student Desk: own schedule, homework, assignments, teacher notifications, submission checklist, progress and feedback.
- Parent Dashboard: child-specific attendance/progress/checkups/concerns, complaints and direct teacher messaging, status tracking and replies.

Parent checkup/complaint/message must route directly to the relevant teacher based on child/class/subject assignment. Parent sees status and teacher reply. Admin escalation is optional and not the mandatory first stop. Do not expose another child's data.

## Theme
Replace the current deep-purple/black feel in the new workflow surfaces with a light Navy palette:
- Primary light navy: #456B9A
- Soft blue: #DCE9F6
- Background: #F4F7FA
- Card: #FFFFFF
- Text: #26364A
- Teal accent: #18A88A
- Amber accent: #F2B65A
Mobile-first, high contrast, large touch targets; Telugu/English labels where practical.

## Cycle Delivery
- Delivery category is Cycle Delivery.
- Assignment preference is optional; default is Anyone.
- Anyone means eligible available cycle partners can receive/accept the job according to backend assignment rules.
- Particular Partner reveals a dropdown of registered cycle-delivery partner names.
- Dropdown list must be populated from the trusted backend, not hardcoded. Only eligible/active partners should appear; show availability if backend supports it.
- A selected partner is saved as the specific assignee. If no partner is selected, preserve Anyone.
- Flow: Category/Catalog -> request details -> pickup/drop -> optional assignment preference -> optional specific partner -> acceptance -> pickup -> tracking -> proof of delivery -> completion.
- Prevent unauthorized access to partner details and validate partner eligibility server-side.

## Task workflow
Consistent lifecycle: To Do -> Assigned -> In Progress -> Review (where applicable) -> Completed. Task card shows task title, assigned person, priority, due date, checklist/progress, comments/attachments, and completion evidence as appropriate. Avoid unrelated changes to existing app workflows.

## Implementation and verification plan
1. Inspect current QA branch HTML and database/RPC contract for partner and Vidyalaya entities.
2. Implement the new UI as additive QA-only code; avoid altering existing push-notification code.
3. Connect each workflow to verified existing backend APIs/RPCs. If a schema/RPC is missing, report blocker and prepare proposed SQL only; do not execute it without approval.
4. Run static syntax checks and workflow regression checks. Report only checks actually executed.
5. Keep Main/Production untouched; no production deployment.
