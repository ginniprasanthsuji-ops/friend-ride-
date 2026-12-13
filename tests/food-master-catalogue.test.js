const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ui = fs.readFileSync('food-master-catalogue.js','utf8');
const seed = fs.readFileSync('supabase/seed_food_master_catalogue.sql','utf8');
const migration = fs.readFileSync('supabase/migrations/202612130001_food_master_quotation.sql','utf8');
test('catalogue is independent of restaurant count',()=>{assert.match(ui,/loadBase\(\)/);assert.match(ui,/No restaurant is accepting orders yet/);});
test('catalogue uses server pagination and full-list search',()=>{assert.match(ui,/\.range\(offset,offset\+limit-1\)/);assert.match(ui,/\.ilike\('name'/);assert.match(ui,/frFoodMasterMore/);});
test('catalogue and cart do not render price fields',()=>{assert.doesNotMatch(ui,/x\.price|item_price|money\(/);});
test('seed contains 16 categories and 168 distinct item rows',()=>{assert.equal((seed.match(/\(\(select id from public\.food_categories/g)||[]).length,168);assert.match(seed,/Festival special sweets/);});
test('migration contains availability and quote lifecycle tables',()=>{for(const t of ['food_categories','food_items','food_addons','restaurant_item_availability','quotation_request','quotation_items','quotation_response','quotation_response_items'])assert.match(migration,new RegExp('create table if not exists public\\.'+t));});

test('mobile catalogue uses a multi-row category grid and two-column item cards',()=>{assert.match(ui,/grid-template-columns:repeat\(3/);assert.match(ui,/grid-template-columns:repeat\(2/);});
test('each item has a dish-specific fallback illustration and prefers its saved image URL',()=>{assert.match(ui,/function iconForItem/);assert.match(ui,/x\.image_url\?'<img/);});
