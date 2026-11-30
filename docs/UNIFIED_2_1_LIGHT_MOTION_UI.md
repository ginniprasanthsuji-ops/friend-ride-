# Unified Frontend 2.1 — Light Motion & Animated Campaign UI

## Design direction
- Trendy, professional, bright/light interface with colorful accent gradients
- Stronger, attractive typography and rounded feature cards
- Smooth tab/panel transitions and hover/press motion
- Animated feature/campaign poster carousel using CSS gradient shimmer and slide rotation
- Poster themes: services, Vidyalaya, campaign/offers
- Reduced-motion accessibility: auto-rotation and motion effects are reduced/disabled when requested by device settings

## Technical implementation
- Shared design layer in dashboards/common.css
- Shared poster/rotation behavior in dashboards/common.js
- No external GIF files or paid APIs required; poster motion is CSS-based. A later campaign upload/backend feature can support real GIF URLs/assets after security/storage design.

## SQL
No SQL for shared CSS/JS presentation-only changes.

## Playwright
Added tests checking banner presence, typography/theme and reduced-motion behavior. CI run pending.

## Safety
Feature branch only; live OTP, background FCM/push, SOS, booking/payment flows not modified.
