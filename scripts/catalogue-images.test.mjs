import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const p=fs.readFileSync('scripts/build-catalogue-images.mjs','utf8');
const m=fs.readFileSync('supabase/migrations/20261213123000_catalogue_image_metadata.sql','utf8');
const u=fs.readFileSync('catalogue-images-ui.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const edge=fs.readFileSync('supabase/functions/catalogue-image-enrich/index.ts','utf8');const samples=JSON.parse(fs.readFileSync('scripts/catalogue-image-samples.json','utf8'));
test('metadata migration is additive',()=>{assert.match(m,/thumbnail_url/);assert.match(m,/image_status/);assert.doesNotMatch(m,/delete\s+from|truncate|drop\s+table/i)});
test('pipeline supports flags, licensed sources and manual protection',()=>{for(const x of ['--category','--limit','--force','--dry-run','open_food_facts','wikimedia_commons','pexels','pixabay','unsplash'])assert.ok(p.includes(x));assert.match(p,/image_status==='manual'/);assert.match(p,/category_placeholder/);assert.match(p,/commons\(cq,true\)/)});
test('catalogue item cards lazy-load photos and use neutral fallback, not emojis',()=>{assert.ok(u.includes('loading="lazy"'));assert.ok(u.includes('onerror'));assert.doesNotMatch(u,/🌾|🍎|🥦|🛍️/);assert.ok(html.includes('loading="lazy"'));assert.ok(html.includes('photo-unavailable'));assert.match(html,/function frProductArt\(item\)\{const url=/)});
test('legacy image enrichment no longer calls Google Custom Search',()=>{assert.doesNotMatch(edge,/GOOGLE_CSE_API_KEY|googleapis\.com\/customsearch/)});

test('offline dry-run has representative categories and variant grouping',()=>{assert.ok(samples.length>=5);const rice=samples.filter(x=>x.normalized_name==='rice');assert.equal(rice.length,2);assert.match(p,/dry_run_sample_only/);assert.match(p,/needs_review:report\.filter/);assert.match(p,/placeholders:report\.filter/)});
test('image-only updates preserve catalogue item identity and order',()=>{assert.match(p,/\.update\(\{image_url:p\.url,thumbnail_url:p\.thumb/);assert.doesNotMatch(p,/\.insert\(|\.delete\(|\.upsert\(/);assert.doesNotMatch(p,/update\(\{[^}]*item_name\s*:/s)});
test('cart and quotation UI include lazy-loaded item photos',()=>{assert.match(html,/x\.imageUrl\?'<img loading="lazy"/);assert.match(html,/thumbnail_url\|\|i\.image_url/);assert.ok(html.includes('frMarketEsc(i.item_name)'))});

test('admin manual override is authenticated, allow-listed, cached, and protected',()=>{assert.match(edge,/body\.action === "manual_override"/);assert.match(edge,/Admin role required/);assert.match(edge,/allowedHosts/);assert.match(edge,/image_status: "manual"/);assert.match(edge,/catalogue-images/);});

test('admin dashboard exposes manual image management and attribution credits',()=>{assert.match(html,/Save manual photo/);assert.match(html,/Photo credits/);assert.match(html,/frImageTable/);assert.match(html,/image_attribution_required/);assert.doesNotMatch(html,/Google Custom Search is used/);});

test('admin dashboard exposes manual image override and attribution review',()=>{
 assert.match(html,/frAdminSaveCatalogueImage/);
 assert.match(html,/frImageItemId/);
 assert.match(html,/frImageCreditUrl/);
 assert.match(html,/frAdminLoadImageCredits/);
 assert.match(html,/list_attributions/);
 assert.match(edge,/body\.action === "list_attributions"/);
});

test('pipeline includes all live catalogue tables including food extras',()=>{
 for(const table of ['fr_catalogue_master_items','fr_partner_catalogue_items','fr_food_items','shop_products','food_items','food_addons'])assert.ok(p.includes("'"+table+"'"),'missing '+table);
 assert.match(p,/foodCats\.get\(r\.category_id\)/);
});
test('food item cards never fall back to an emoji or icon',()=>{
 assert.doesNotMatch(fs.readFileSync('food-master-catalogue.js','utf8'),/parentNode\.textContent=.*🍽️/);
 assert.match(fs.readFileSync('food-master-catalogue.js','utf8'),/photo-unavailable/);
});
test('partner catalogue renders saved master product photos',()=>{
 assert.match(html,/function frProductArt\(item\)\{const url=/);
 assert.match(html,/imageUrl:x\.image_url/);
});

test('customer and restaurant food quotation views show item photos',()=>{
 const q=fs.readFileSync('food-quotation-workflow.js','utf8');
 assert.match(q,/const photoTag=/);
 assert.match(q,/imageMap\.get\(it\.display_name\)/);
 assert.match(q,/loading="lazy"/);
});
