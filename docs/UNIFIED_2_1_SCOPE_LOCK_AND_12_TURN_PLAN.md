# FRIEND RIDE Unified Front-End 2.1 — Locked Scope & Completion Plan

## Scope lock
This document locks the currently requested scope. Do not add unrelated features or remove/change existing workflows.

## Preserve existing behavior (regression-sensitive)
OTP/authentication, registration, role selection/routing, ride/order/payment flows, SOS/emergency controls, FCM registration/tokens/permissions/background handlers/notification UI.

## UI
Professional white/light theme; responsive spacing/typography/cards; animated campaign posters; lightweight GIF/animation for delivery vehicle types; smooth transitions; loading/skeleton states; hover/press effects; reduced-motion support.

## Delivery tracking
Vehicle-specific cycle/bike/car animation; map with actual location and route; ETA/distance/timestamp; approx. 2-minute updates where backend/location permissions/network support; delivery status timeline. No fabricated location movement.

## Vidyalaya
Teacher: classes/subjects, homework assignments, checklist, submissions, review/report.
Student: homework checklist, pending/completed, submission/report, subject progress.
Parent: attendance, homework status, subject progress, pending tasks, activity/progress report.

## Campaign marketing
Admin-only campaign manager; public push to all eligible app users; customer/driver/partner audiences; title/message/offer/deep link; preview/confirmation; hourly schedule toggle; preferences/consent/opt-out, quiet hours, duplicate prevention, queue/retry, pause/stop, logs/history.

## Engineering
HTML/CSS/JS scripts and index.html integration, modular dashboards, required SQL/schema/RLS/RPC, backend/edge functions, CI workflow, Playwright, functional and full regression tests.

## Safety
No Main/Production changes during this work without separate explicit authorization. Keep work on the Unified 2.1 feature branch. Review migrations and security policies before applying to QA; never silently apply destructive schema changes. Treat existing push and safety flows as locked.

## 12-step delivery roadmap
1 Scope lock and audit
2 Regression baseline
3 Shared light UI/motion
4 Animated vehicle assets
5 Tracking UI/map/ETA/refresh
6 Customer/driver/partner integration
7 Vidyalaya teacher
8 Vidyalaya student
9 Vidyalaya parent
10 Campaign manager/public push/hourly scheduler
11 SQL/backend/security/CI
12 Final Playwright/mobile/full regression and report

## Reporting
Every work turn reports authored/committed/tested/passed/live integration separately and gives a verified overall percentage. Prototype is not counted as live.
