import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const p=fs.readFileSync('scripts/build-catalogue-images.mjs','utf8');
const m=fs.readFileSync('supabase/migrations/20261213123000_catalogue_image_metadata.sql','utf8');
const u=fs.readFileSync('catalogue-images-ui.js','utf8');const html=fs.readFileSync('index.html','utf8');
test('metadata migration is additive and does not alter catalogue identity',()=>{assert.match(m,/thumbnail_url/);assert.match(m,/image_status/);assert.doesNotMatch(m,/delete\\s+from|truncate|drop\\s+table|update\\s+public\\.fr_catalogue_master_items/i)});
test('pipeline supports flags, licensed sources and manual override',()=>{for(const x of ['--category','--limit','--force','--dry-run','open_food_facts','wikimedia_commons','pexels','pixabay','unsplash'])assert.ok(p.includes(x));assert.match(p,/image_status==='manual'/)});
test('UI image helper lazy loads and uses broken-image fallback, no emoji',()=>{assert.ok(u.includes('loading="lazy"'));assert.ok(u.includes('onerror'));assert.doesNotMatch(u,/🌾|🍎|🥦|🛍️/);assert.ok(html.includes('loading=\\\'lazy\\\''));assert.doesNotMatch(html,/functions\\.invoke\\(['\"]catalogue-image-enrich/)});
