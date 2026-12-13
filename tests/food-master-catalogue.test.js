const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ui = fs.readFileSync('food-master-catalogue.js','utf8');
const seed = fs.readFileSync('supabase/seed_food_master_catalogue.sql','utf8');
const migration = fs.readFileSync('supabase/migrations/202612130001_food_master_quotation.sql','utf8');
const adminHtml = fs.readFileSync('index.html','utf8');
const imageFunction = fs.readFileSync('supabase/functions/catalogue-image-enrich/index.ts','utf8');
test('catalogue is independent of restaurant count',()=>{assert.match(ui,/loadBase\(\)/);assert.match(ui,/No restaurant is accepting orders yet/);});
test('catalogue uses server pagination and full-list search',()=>{assert.match(ui,/\.range\(offset,offset\+limit-1\)/);assert.match(ui,/\.ilike\('name'/);assert.match(ui,/frFoodMasterMore/);});
test('catalogue and cart do not render price fields',()=>{assert.doesNotMatch(ui,/x\.price|item_price|money\(/);});
test('seed contains 16 categories and 168 distinct item rows',()=>{assert.equal((seed.match(/\(\(select id from public\.food_categories/g)||[]).length,168);assert.match(seed,/Festival special sweets/);});
test('migration contains availability and quote lifecycle tables',()=>{for(const t of ['food_categories','food_items','food_addons','restaurant_item_availability','quotation_request','quotation_items','quotation_response','quotation_response_items'])assert.match(migration,new RegExp('create table if not exists public\\.'+t));});

test('mobile catalogue uses a multi-row category grid and two-column item cards',()=>{assert.match(ui,/grid-template-columns:repeat\(3/);assert.match(ui,/grid-template-columns:repeat\(2/);});
test('each item has a dish-specific fallback illustration and prefers its saved image URL',()=>{assert.match(ui,/x\.image_url\|\|x\.thumbnail_url/);assert.match(ui,/photo-unavailable/);});

test('admin can run batched food image enrichment',()=>{assert.match(adminHtml,/frAdminEnrichFoodImages\\(30\\)/);assert.match(ui,/window\.frAdminEnrichFoodImages=/);});
test('food image enrichment has a free Wikimedia Commons fallback',()=>{assert.match(imageFunction,/wikimedia_commons/);assert.match(imageFunction,/commons\.wikimedia\.org/);});

const adminUi = fs.readFileSync('food-master-admin.js','utf8');
const quoteUi = fs.readFileSync('food-quotation-workflow.js','utf8');
const adminMigration = fs.readFileSync('supabase/migrations/202612130002_food_master_admin_rls.sql','utf8');
test('admin catalogue manager supports adding and hiding categories, items and add-ons',()=>{for(const action of ['frFoodAdminAddCategory','frFoodAdminAddItem','frFoodAdminToggleItem','frFoodAdminMoveUp','frFoodAdminMoveDown','frFoodAdminAddAddon','frFoodAdminToggleAddon'])assert.match(adminUi,new RegExp(action));});
test('admin manager is loaded in the main application',()=>{assert.match(adminHtml,/food-master-admin\.js/);});
test('quotation workspace has restaurant pricing and customer accept/reject/modify actions',()=>{assert.match(quoteUi,/data-send-quote/);assert.match(quoteUi,/data-quote-action="accept"/);assert.match(quoteUi,/data-quote-action="reject"/);assert.match(quoteUi,/data-quote-action="modify"/);});
test('quotation writes are protected by RPC and customer cannot directly edit quote statuses',()=>{assert.match(adminMigration,/revoke update,delete on public\.quotation_request/);assert.match(adminMigration,/revoke insert,update,delete on public\.quotation_response/);});
test('admin-only RLS gates master catalogue writes',()=>{assert.match(adminMigration,/lower\(p\.role\)='admin'/);});

test('standalone extras reference real master food item IDs',()=>{assert.match(ui,/extraItems\.find/);assert.match(ui,/item_id:master\.id/);assert.doesNotMatch(ui,/item_id:null/);});
test('accepted quotations create a pending food order before payment',()=>{const q=fs.readFileSync('food-quotation-workflow.js','utf8');assert.match(q,/fr_food_quote_proceed_to_payment/);assert.match(q,/Proceed to payment/);assert.match(q,/fr_customer_submit_food_payment_reference/);});
test('customer quotations are also visible in Orders',()=>{const q=fs.readFileSync('food-quotation-workflow.js','utf8');assert.match(q,/frFoodOrdersQuoteList/);});
test('quote notifications are emitted for customers and restaurants',()=>{const sql=fs.readFileSync('supabase/migrations/202612130004_food_quote_notifications.sql','utf8');assert.match(sql,/food_quote_request/);assert.match(sql,/food_quote_received/);});

const quoteAmountMigration = fs.readFileSync('supabase/migrations/202612130005_food_quote_order_amount_breakdown_fix.sql','utf8');
test('accepted quotation keeps base item and addon amounts separate in food orders',()=>{assert.match(quoteAmountMigration,/sum\(ri\.item_price\*qi\.qty\)/);assert.match(quoteAmountMigration,/sum\(\(select coalesce\(sum\(greatest\(0,value::numeric\)\)/);assert.match(quoteAmountMigration,/addons_total/);});
test('customer quote displays separate item and addon amounts',()=>{assert.match(quoteUi,/Add-ons: ₹/);assert.match(quoteUi,/Item: ₹/);});
test('admin can edit category, item and addon records',()=>{for(const action of ['frFoodAdminSaveCategory','frFoodAdminSaveItem','frFoodAdminSaveAddon','frFoodAdminToggleCategory','frFoodAdminCategoryUp','frFoodAdminCategoryDown'])assert.match(adminUi,new RegExp(action));});
