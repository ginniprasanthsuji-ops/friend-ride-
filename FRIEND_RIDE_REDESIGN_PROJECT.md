# FRIEND RIDE — REDESIGN PROJECT

Status: IN PROGRESS
Branch policy: MAIN ONLY
Baseline: 2026-12-05
Target: 100% verified UI redesign matching the seven user-provided reference screenshots.

## Non-negotiable design direction
- Treat the seven reference screenshots supplied by the user as the visual source of truth.
- Rebuild the FRIEND RIDE home experience with the same section hierarchy, category order, card counts, grid density, card proportions, image ratios, spacing, typography hierarchy, rounded corners, soft shadows, and blue/orange brand treatment.
- Replace the old iconography throughout the app, not only on the home screen.
- Replace category/service imagery throughout both category listing screens and their nested/detail screens. Every image must match its label and service meaning.
- Smart Grocery EMI artwork must show a grocery cart/basket with a clearly visible DIGITAL CALCULATOR and EMI cue. Do not use an abacus.
- Booking workflows already implemented are UI-only scope: preserve existing booking behavior, handlers, data flow, and validation; do not rewrite booking logic.
- Preserve login/OTP, registration, Book Ride, ERS/RRS, background push notifications, FCM/token registration, and existing data/backend integrations.
- No SQL/database migrations as part of this UI-only redesign.
- Work on Main only. Do not create or use QA branches.

## Work breakdown
### Phase 1 — Inventory and baseline audit
- [ ] Inventory all screens, sections, category cards, nested screens, icon sources, and image assets.
- [ ] Identify existing shared card/icon/image components and CSS tokens.
- [ ] Map all click handlers and navigation targets before changing markup.
- [ ] Record baseline screenshots and existing responsive breakpoints.
- [ ] Identify protected booking/auth/push/ERS/RRS code paths.

### Phase 2 — Home screen reference replication
- [ ] Header, brand, location, notification and profile controls.
- [ ] Hero banner and search field.
- [ ] Featured Stores cards and See All action.
- [ ] Home Services cards and See All action.
- [ ] More FRIEND RIDE Services section.
- [ ] Additional services: Goods, Parcel, ERS/RRS, Laundry, Schedule, All Services.
- [ ] Bottom navigation and cart badge.
- [ ] Match card count/order, sizing, image ratio, spacing and typography to reference.

### Phase 3 — Global icon and image replacement
- [ ] Create one consistent icon/image visual language.
- [ ] Replace all legacy icons across every app screen.
- [ ] Replace all category and service card images.
- [ ] Replace nested category/detail screen images and icons.
- [ ] Ensure image-label semantic match and no missing/broken assets.
- [ ] Ensure Smart Grocery EMI uses cart + digital calculator, no abacus.

### Phase 4 — Nested screen redesign
- [x] Friend Mart Store Browse and Customer Catalogue visual refresh (existing dynamic grids, category selectors, search and GPS controls retained).
- [x] Home Services inner booking screen visual refresh (form layout, service hero, fields and CTA styling; existing booking form IDs and submit handler preserved).
- [x] Cycle Delivery, TASKO, Vidyalaya and Smart Grocery EMI screen styling (including functional EMI amount keypad; workflow logic preserved).
- [x] Goods Delivery, Parcel Delivery and Laundry detail-screen visual refresh (existing IDs and handlers preserved).
- [x] ERS/RRS and Schedule screens (responsive visual styling added; existing IDs, tabs and handlers preserved).
- [ ] Dashboard and menu surfaces touched by the global icon system.
- [ ] Preserve existing booking workflows and all existing actions.

### Phase 5 — Responsive and accessibility polish
- [ ] Mobile layout and reference-sized card proportions.
- [ ] Tablet/desktop adaptation without breaking mobile reference.
- [ ] Touch target sizing, contrast, readable labels and reduced-motion behavior.
- [ ] Image loading/fallback and performance checks.

### Phase 6 — Regression and release verification
- [ ] Verify every card, icon button, See All action and bottom navigation target.
- [ ] Verify nested screen navigation and back behavior.
- [ ] Verify Book Ride and other existing booking flows unchanged.
- [ ] Verify login/OTP and registration unchanged.
- [ ] Verify ERS/RRS and background push behavior unchanged.
- [ ] Run available Playwright/E2E and mobile regression checks.
- [ ] Verify Main deployment and live UI before marking 100%.

## Progress accounting
- Overall completion is calculated from verified work only; planned or generated mockups do not count as implementation.
- Phase 1: 10% (initial home/source audit only; full inventory pending)
- Phase 2: 30% (Featured Stores, Home Services cards, Friend Mart Browse/Catalogue and Food/Restaurant Catalogue visual refreshes; remaining home sections pending)
- Phase 3: 0%
- Phase 4: 28% (Home Services, Friend Mart Catalogue, Food/Restaurant Catalogue, Cycle Delivery, TASKO, Vidyalaya, Smart Grocery EMI, Goods Delivery, Parcel Delivery and Laundry UI refresh; ERS/RRS and Schedule screens pending)
- Phase 5: 0%
- Phase 6: 0%
- Overall: 13% implementation verified (Featured Stores, Home Services cards/booking screen, Friend Mart Browse/Catalogue, Food/Restaurant Catalogue, Cycle Delivery, TASKO, Vidyalaya, Smart Grocery EMI, Goods Delivery, Parcel Delivery and Laundry UI refresh; global icon replacement, remaining inner screens, tests and deployment remain pending).

## Change log
- 2026-12-05: Project scope created from the seven reference screenshots and user's global icon/image replacement requirements.
- 2026-12-05: Confirmed Main-only workflow and UI-only scope; booking logic and protected workflows must remain unchanged.
- 2026-12-05: Main `index.html` updated with a visual-only redesign for Featured Stores (Fresh Grocery, Popular Food, Medical Store) and Home Services (Electrician, Plumber, AC Service, Appliance Repair, House Cleaning, Painting). Existing click handlers and Book Ride markup were not edited. Commit: `1d468d7836935f1f9136ef0f524228b179efe2ea`.
- 2026-12-05: Main `index.html` received a visual-only Home Services inner-screen refresh. Existing form IDs, profession options, validation, and `submitServiceRequest()` handler were preserved. Commit: `7571e8dc2eb114cb874e25a4d55133ec377e0c04`.
- 2026-12-05: Main `index.html` received visual-only Friend Mart Store Browse, Customer Catalogue, Food Delivery and Restaurant Catalogue styling. Dynamic grid targets, search/GPS handlers, category selectors and checkout actions were preserved. Commit: `ad479068dd88fad6fc38247fa0b554230c38786e`.
- Verification note: source-level implementation only. Browser/Playwright and live deployment verification have not yet been run.

- 2026-12-05: Updated dynamically rendered TASKO and Vidyalaya request forms, refined Cycle Delivery form controls, and added a working digital amount keypad to Smart Grocery EMI. Calculator writes the selected amount into the existing requested-limit field. Existing submit handlers, local-draft behavior, catalogue selection, GPS actions and backend calls remain unchanged. UI-only; no images, SQL or protected ride/auth/push logic touched.

- 2026-12-05: Added responsive, UI-only styling for Goods Delivery, Parcel Delivery and Laundry detail screens. Existing form IDs, price-estimate buttons, validation and request handlers remain unchanged. No images or SQL changes. Commit: 75d6c6820dc61804b890bd89311b03820c957730.

- 2026-12-05: Added a responsive UI-only redesign for the Cycle Delivery customer booking modal: clearer step bar, section headers, form controls, selected service/partner/schedule states, status panel and sticky review action. Existing field IDs, inline actions and booking preparation handler were preserved. No images, SQL, Book Ride, OTP or push-notification code changed. Browser/Playwright/live deployment verification remains pending.

- 2026-12-05: Added a responsive visual refresh for the Partner Dashboard workspace and its related Partner Orders, Products, Inventory, GST and Catalogue surfaces. Updated dashboard hero, KPI tiles, quick-action cards, form controls and order-filter layout. Existing inline actions, page IDs, fields and backend workflow calls were left intact. UI-only; no SQL, Book Ride, OTP or push-notification changes. Browser/Playwright/live deployment verification remains pending. Commit: `7d648542598d6fe9035c6defc0d1a3fcfe4da170`.

- 2026-12-05: Added responsive, UI-only styling for the Cycle Delivery Partner Dashboard workspace: operational banner, live summary tiles, refresh/availability controls, order-status shortcuts, navigation sections, active workspace and order cards. Refined the shared TASKO/Vidyalaya request modal form surfaces without changing modal content, IDs or handlers. Existing backend authentication, RPC calls, refresh behavior and order actions were not changed. No SQL, Book Ride, OTP or push-notification changes. Browser/Playwright/live deployment verification remains pending. Commit: `c3ea693a8aaac1b3a4ca9f7b885b3f3982ce768c`.

- 2026-12-05: Added UI-only responsive styling for the TASKO request workflow and Vidyalaya School Connect workspace. TASKO form labels, fields, submit/status surfaces and the existing EMI calculator presentation were refined; Vidyalaya overlay, header, responsive stats, cards, role navigation, fields and notices were refreshed. Existing workflow functions, school membership queries, RPC calls, form behavior and IDs were preserved. No SQL, Book Ride, OTP or push-notification changes. Browser/Playwright/live deployment verification remains pending. Commit: `e89a1dabfbc992734a94423f0dd66deb46f81a99`.


- 2026-12-05: Added a responsive light-navy visual refresh for Scheduled Booking and FRIEND RIDE Station ERS/RRS screens. Updated spacing, section hierarchy, tabs, form fields, focus states and live-ride cards using CSS-only overrides. Existing element IDs, inline navigation/tab handlers, validation and backend workflows were not changed. No SQL, images, Book Ride, OTP or push-notification code changed. Commit: `8128ecdba022eff2b5638cca1927a06f17f03c2f`. Browser/Playwright and live deployment verification remain pending.

- 2026-12-05: Replaced the Smart Grocery EMI numeric keypad with a six-place interactive abacus (Lakhs, Ten-thousands, Thousands, Hundreds, Tens, Ones). Bead selection updates the displayed amount; Use Amount transfers it into the existing requested-limit field; manual field edits update the beads. Existing application submit/catalogue draft workflow is preserved. Added responsive light-navy styling. Commit: `5aa92e341cf1119f0647136f4fdd407750661bde`. Automated verification pending.

- 2026-12-05 correction: The abacus change was made based on a mistaken interpretation of the requested calculator UI. Restored the original numeric keypad calculator in Smart Grocery EMI and removed the abacus-specific styling. The restored calculator is committed in `01f79cfea310815d4e526e672b56ed568a888ac8`. Do not reintroduce an abacus unless explicitly requested.

- 2026-12-05: Corrected the Home screen card-grid proportions in Main to better match the supplied seven reference screenshots: Featured Stores and Home Services now use four-column mobile grids, the More Services feature artwork retains a two-column layout, and the EMI feature art uses a drawn digital-calculator motif rather than an abacus glyph. UI-only CSS adjustments; no booking handlers, auth/OTP, ERS/RRS, push notifications, database or SQL were changed. Commit: 669b57713f9010afd9068979cd5711df9ff81205. GitHub Actions deployment and Playwright regression were triggered for this commit; results pending at time of log entry. Reference screenshot artwork has not yet been extracted into production image assets; do not mark image replication complete.

- 2026-12-05: Restored the requested blue FRIEND RIDE Home hero/header in Main using the supplied reference: blue gradient panel, white brand title/tagline, framed visible logo, white profile button and blue search CTA. Updated existing reference-match CSS instead of adding another overlay. Commit: a781a863253ef0422f4e37dfb95194d8e32e805c. GitHub Pages deploy run 47504639965 completed successfully; Pages build run 47504639154 build succeeded and deploy job was queued at last check. Playwright run 47504639964 and Main Regression run 47504640000 were still in progress at last check. Overall verified redesign remains 13% per the existing phase-weighted tracker; do not inflate it based on a single header change. Seven-image production asset replication and mobile visual verification remain incomplete.

- 2026-12-05: Reopened and visually inspected all seven supplied reference images (Home, multi-service UI, all-in-one service layouts and RRS screens). Applied a reference-driven Home card correction in Main: Featured Stores now has four cards including Local Stores; Home Services uses the three-column card layout shown in the supplied reference; service artwork reveals the existing illustration assets rather than being covered by emoji/gradient overrides. Existing button onclick/login navigation handlers are preserved. UI-only; no SQL, auth/OTP, Book Ride, ERS/RRS logic or push notifications changed. Commit: 7da8a71c4413de3110d648a5124a64d6ce64831f. Pages deployment and regression checks must be verified separately; do not count this as full seven-image replication.

- 2026-12-05: Redesign iteration: refined the existing blue Home hero/header and search bar in Main for narrow mobile widths. Improved logo/title/profile sizing, line wrapping, input/button touch sizes, placeholder contrast, and search-results scroll bounds. Preserved existing frHomeSearch/frHomeSearchGo and profile click handlers; presentation-only CSS, no SQL/backend/auth/OTP/ride/ERS/RRS/push changes. Commit: c845387ede80cbbcbe5883f5b557011d16f35adb. Previous iteration's Pages deployment for 7da8a71c succeeded; this new commit's own deployment and regression status must be checked before calling it live.

- 2026-12-05: Ride booking card UI pass on Main. Refined Bike/Auto/Car image cards to clean light-blue, image-first cards with responsive image heights, readable compact labels/fare text, clearer selected state, and keyboard focus outline. Removed the decorative ride-header photo overlay to keep the title area clear. Preserved all existing images, IDs, data-vehicle attributes, setRideType() click handlers, fare display and Book Ride/ERS/RRS logic. CSS-only; no SQL, OTP, auth, push or backend changes. Commit: 7325364d1c706baf2afd67b159c3835861f6aa1f. Deployment and regressions must be checked for this exact commit.

- 2026-12-05: Continued the Main-branch redesign by replacing the 14 Explore service-category emoji glyphs with consistent inline vector artwork (ride, food, mart, parcel, goods, home services, schedule, ERS/RRS, laundry, banking, bills, catering, DJ and beauty). Existing category labels, button markup, onclick handlers and navigation targets were preserved. The Book Ride workflow, OTP/login, ERS/RRS logic, push notifications, database and SQL were not changed. Source committed as `30b12d11e6577813e67432ee81b8b73414926a68`. This is a partial icon pass only: global icon/image replacement, browser rendering, Playwright regression and live deployment verification remain pending; no overall percentage increase until verified.

- 2026-12-05: Continued the Main-only redesign by replacing 41 drawer navigation emoji icons with consistent inline SVG line icons across Home, dashboards, service navigation, account, business/admin and support menu entries. Preserved every existing menu button, onclick handler, target page, labels and drawer behavior. Presentation-only update; no SQL, Book Ride, OTP/login, ERS/RRS logic, push notifications or backend integrations changed. Commit: `b2c86362645038855dda278a8e77573aee6987bb`. Latest Main live deployment must be checked for this exact commit; browser/Playwright and Main regression verification remain pending. Overall percentage remains 13% until verification and the tracker weighting is reconciled.


- 2026-12-05: Started the Unified Delivery Partner Portal on Main. Added `delivery-partner.html` with responsive partner workspace sections (overview, 10-slot selection preview, assignments, rides, earnings and profile), shared FRIEND RIDE Supabase auth storage key, and explicit empty states instead of fabricated live jobs/earnings. Added `delivery-partner.webmanifest` for Chrome install metadata and added a Partner entry to the existing fixed bottom navigation in `index.html`. Scope covers eligible Shop/Friend Mart, Food, Courier/Parcel, Goods, Cycle Delivery, Bike/Auto/Car and Engage Ride visibility while preserving ride and delivery workflows as separate types. No SQL/schema/RLS changes, no new service-worker changes, no OTP/auth/push handler changes. Live slot reservation, assignment feed, role authorization and earnings remain pending schema/RLS/event-flow audit; browser/Playwright and live deployment verification not yet completed. Commits: portal `f8a2290edcc65b48e60b024b61b0cc6918eb9075`, manifest `b2ead22df3ce1ac18796866f774aa484f35ec413`, Main navigation link `ee964bee0b4a87044940398c4792f7a82866e35d`.

- 2026-12-05: Delivery Partner Portal production database foundation applied to the Main FRIEND RIDE Supabase project `fglyplxcczdjtfwobtzh`. Added `fr_delivery_partner_slots` with RLS and a maximum-10-slot authenticated RPC, plus `fr_delivery_partner_portal_list_jobs()` for already-assigned Shop, Food, Parcel, Cycle, Bike/Auto/Car ride and ERS/RRS work. Both RPCs require an approved driver or approved delivery/ride partner; anonymous execution is revoked. Existing source order/ride rows and their status/OTP/payment handlers are not rewritten. Database verification confirmed the table, RLS and both RPC signatures. Migration file committed on Main: `supabase/migrations/20261205060000_delivery_partner_portal_slots_and_unified_jobs.sql`; database migration applied successfully. Portal frontend now calls the slot-save and assigned-job RPCs and separates delivery assignments from ride work. Commits: SQL migration file `84afd408662bdf25450b995dc11d2c68b6dabcc3`; portal integration `9cd347f987ce4c8b94ac365e2d3a8f00f2608b71`. Important remaining scope: unassigned job discovery/claiming and dispatch are not yet connected; market/Friend Mart partner orders are shop-owner orders and are not treated as courier assignments; Goods-specific source table/workflow still needs confirmation; earnings/settlement mapping is pending. Saved-slot readback/date editing, browser/Playwright testing and live deployment verification remain pending. Supabase advisors also reported pre-existing unrelated findings; the existing public station live-rides view was flagged as SECURITY DEFINER and was not modified in this change.


- 2026-12-05: Continued Delivery Partner Portal integration on Main. Applied Supabase migration `delivery_partner_portal_slot_readback_and_overlap_guard`: added authenticated `fr_delivery_partner_portal_list_slots(date)` with approved-partner authorization and date-window validation; hardened slot save RPC to use India-local date validation and reject overlapping time windows. Updated `delivery-partner.html` with work-date selection (today through 30 days), eight distinct non-overlapping two-hour slots, saved-slot readback on date change/sign-in, and post-save refresh. Verification confirms slots table exists, RLS is enabled, list/save/jobs RPCs exist, authenticated execution is granted and anon execution is denied. Main commits: migration `ba7ea141033123231b6bf2718eddf161ccee4311`; portal `39322cfb3280e0b5f96d43077d06ae2cc70a6032`. Still not 100%: real approved-partner session test, dispatch/claim for unassigned work, Friend Mart courier mapping, Goods source, authoritative earnings/settlement, status/OTP actions, Playwright/regression and exact-commit live deployment verification remain outstanding. Do not claim production readiness or 100% yet.


- 2026-12-05: Added safe available-dispatch integration for Parcel and Cycle Delivery on Main. Applied Supabase migration `delivery_partner_portal_safe_available_parcel_feed`, adding an approved-driver-only parcel summary RPC that returns no customer names, phone numbers or addresses; anonymous execution is revoked. Portal now loads available parcel and cycle jobs and accepts them through the existing atomic source RPCs `fr_driver_accept_parcel` and `fr_cycle_delivery_accept_order`, preserving each source workflow's own status/OTP/completion rules. Database verification confirms parcel feed exists, anon execute is denied, authenticated execute is granted, and authenticated execute access exists for the existing parcel/cycle list and accept RPCs. Commits: migration `235e7aa66c5967595e4e8cec9677c75f9fc83cef`; portal `7d5e633f02bb805fb94d1f7374352470df7160e1`. Not yet verified with a real approved driver/cycle-partner session. Shop/Food/Friend Mart routing, Goods source, rides/ERS/RRS available dispatch, earnings/settlements, customer-authorized delivery status/OTP actions, full browser regression and deployment checks remain pending.


- 2026-12-05: Added Shop/Friend Mart notified-offer feed. Supabase migration `delivery_partner_portal_list_notified_shop_offers` creates authenticated-only `fr_delivery_partner_portal_list_shop_offers()`, joining only current-priority notified candidate rows to Shop orders and returning order ID/number and response deadline (no customer address/phone). Reuses existing atomic `fr_accept_partner_order(p_order_id)` which locks the route, verifies current notified candidate/deadline, and supersedes other candidates. Portal renders the offers and Accept action; fixed session initialization to load dispatch offers after assigned jobs. DB verification: RPC exists, anon execute=false, authenticated execute=true. Commits: migration `fff4a776113a2e93b9180f182031a289447682ab`; portal offers `7a1312b9123fa48ee96770dbb9603f73077385c0`; portal initialization fix `867e2ca1b4a0e50db0290396ce287111d1d2a8f0`. Main Regression #263, Playwright #532 and Pages Deploy #258 were queued at last check; no pass/deploy claim until completed. Real approved partner session test remains outstanding.


- 2026-12-05: Added Food delivery dispatch for platform-managed `friend_ride` orders only. Migration `20261205093000_delivery_partner_portal_food_dispatch.sql` creates authenticated-only `fr_delivery_partner_portal_list_available_food()` and atomic `fr_delivery_partner_accept_food(uuid)`. Eligibility requires approved driver or approved food/delivery partner; feed returns only order reference, restaurant name and created time, never customer address/phone. Claim changes delivery row from waiting/unassigned to assigned; existing pickup/delivery/OTP progression is left untouched. Portal now renders Food offers and calls the claim RPC. DB verification: both RPCs exist, anon execute=false, authenticated execute=true. Commits: migration `de290ab24e9f57ca7427409aa4b53e4b3fbef118`; portal `0da981706f3cc2afb24ded1dde91fc5d29ae6ba4`. Initial Main/Playwright runs on that portal commit were cancelled by subsequent push activity; deploy run #261 was queued at last check. Real approved partner session test remains outstanding.

- 2026-12-05: Continued Delivery Partner Portal work on Main. Fixed a rendering defect where the assigned-jobs renderer replaced the entire Assignments panel and removed the available-dispatch container; it now renders into dedicated assigned-delivery and assigned-ride containers. Added a live active-assignment count from the authenticated assigned-job RPC. Completed-today and earnings are explicitly marked unavailable until authoritative completion timestamps and settlement-ledger sources are integrated; no estimated earnings are displayed. Saved slots are loaded after a successful approved-partner feed check, and session read errors now show recovery guidance. Added Playwright coverage for the approved-session dispatch rendering path and signed-out guidance. No SQL migration, Book Ride, OTP, ERS/RRS, FCM/push or service-worker changes. Main commits: portal fix `10174895b61deae11b3825c0fe6ee0518ecf1faa`; Playwright coverage `37124c5f7e3846ddae2453472a8777d145cc28a7`. Main Regression run #276 and Pages Deploy run #271 are running; final pass/deploy verification is pending. A pre-existing critical Supabase advisor finding on `public.fr_station_live_rides_public` (SECURITY DEFINER view) was observed and deliberately left untouched because it is outside this portal change and protected station behavior must not be altered without a scoped review.
\n- 2026-12-09: Restaurant Partner Portal backend completed in Main. Added migration `20261209143000_restaurant_partner_portal_access.sql` with least-privilege authenticated SELECT/INSERT grants, menu price/availability column UPDATE grants, and two SECURITY DEFINER RPCs restricted to authenticated users. Existing owner/admin/customer RLS policies are preserved. `fr_restaurant_set_order_status` permits only placed→accepted/rejected, accepted→preparing, and preparing→ready for the authenticated owner of an approved restaurant; it updates only `order_status`, allowing existing notification/reward triggers to continue. `fr_restaurant_set_accepting_orders` changes only the authenticated owner's approved restaurant availability. Portal controls now call these RPCs; direct table UPDATE on orders/restaurants is not granted. Verified grants and function execute privileges in Production; anon cannot execute either RPC. Added Playwright mock coverage for order transitions and open/close controls. Live account/order testing remains pending because current Production tables contain zero restaurant/order rows. No OTP, Book Ride, ERS/RRS, FCM/push or service-worker code was changed. Commits: migration `bf41a50f13010185d85bc9b9458da5011ff71a36` (corrected row-count check `ecec6ee8377d4a25ed130ff27dc5cf3f686c5f7e`); portal RPC wiring `69fb6dd7c7596919ff21be50e4eeb30cb4fc0763`; Playwright coverage `8e4e8b708aaa5786d2dd5a35b508d77c748169d8`. Deployment and final regression for these latest commits are pending verification.\n
- 2026-12-09: Added the customer Food Delivery order-detail/tracking interface to the existing Main `index.html`. Food rows in My Bookings & Orders now expose View Order Details; the responsive screen displays order status/progress, ETA only when a timestamp is stored, customer delivery address with View More/Less, ordered items, delivery partner and restaurant contact actions, payment status and item/add-on/discount/delivery-fee/total billing. Refresh polls the protected order-detail RPC every 20 seconds while the screen is open. Added additive food-order fields for optional ETA, cutlery, add-ons, discount and cash-change details. Production migration `customer_food_order_details_tracking` applied; RPC is SECURITY DEFINER with empty search_path, explicit auth.uid() ownership validation, minimal order-scoped output, and EXECUTE revoked from PUBLIC/anon and granted only to authenticated. Added Playwright entry/auth-guard tests. Existing Book Ride, OTP, ERS/RRS and push-notification handlers were not changed. Live customer-order verification remains pending because the screenshot's order number was not present in the connected Production database at verification time. Commits: index UI `1b85cb57dbfbd46875262e436c9da5c3f8bb6727`; migration file `9ba3af4d9ba51741f47fc6a6f4b51bdf920365bc`; Playwright tests `e11535483b97f4e7ba038e9a8bab15559f49147b`.
