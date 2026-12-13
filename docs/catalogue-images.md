# FRIEND RIDE catalogue images

## Diagnosis
Production check on 2026-12-13: master catalogue 2,070/2,070 missing image URLs; partner catalogue 1,400/1,407 missing. The previous UI/Edge Function path queried Google Custom Search image results (not an allowed source); the function's earlier implementation also used a wrong food table name. In the current UI, the customer shop card had an image renderer but the partner catalogue used an empty `frProductArt()` stub, while the food menu replaced failed/missing image URLs with emoji. This caused stored image URLs not to be rendered consistently. The food menu also needed `thumbnail_url` in its select list. The UI fixes now render stored photos with lazy loading and neutral failure states; no page-load image search is used.

## Storage and sources
The pipeline reads `fr_catalogue_master_items`, `fr_partner_catalogue_items`, `fr_food_items`, `shop_products`, `food_items`, and `food_addons`; it stores WebP originals and 150px thumbnails in the Supabase Storage bucket `catalogue-images`, which was created as a public-read, service-role-write bucket with a one-year cache policy. It groups pack-size variants by category and normalized base name, reuses verified existing image URLs, protects `image_status=manual`, and uses upserted stable storage paths to avoid duplicate objects. Source priority: Open Food Facts (product photos CC BY-SA 3.0), configured Pexels/Pixabay/Unsplash official APIs, then Wikimedia Commons. Stock results are screened by title/alt/tag relevance before processing. No image-search API is called by the UI. Manual images are protected by `image_status=manual`.

## Run
```bash
npm install --save-dev sharp @supabase/supabase-js
export SUPABASE_URL='https://YOUR_PROJECT.supabase.co'
export SUPABASE_SERVICE_ROLE_KEY='YOUR_SERVICE_ROLE_KEY'
node scripts/build-catalogue-images.mjs --dry-run
node scripts/build-catalogue-images.mjs --category 'Grocery & Kirana' --limit 100
node scripts/build-catalogue-images.mjs
npm run test:catalogue-images
```
Optional env keys: `PEXELS_API_KEY`, `PIXABAY_API_KEY`, `UNSPLASH_ACCESS_KEY`. Never commit secrets. Flags: `--category NAME`, `--limit N`, `--force`, `--dry-run`. Reports: `reports/catalogue-images/catalogue-images.json` and `.csv`.

If an item-specific match is unavailable, the pipeline tries a category-specific Wikimedia Commons photo and marks it `placeholder`; items with no defensible licensed item or category photo remain `needs_review`. Do not misrepresent category photos as exact item photos. This run environment did not provide `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, stock API keys, or image-generation credentials. The GitHub workflow therefore runs a sample-only offline dry run and does not populate the live database. Automatic image-generation API integration is not enabled; no undocumented image API is assumed. The pipeline rejects images under 200px and low-entropy/blank images; watermark, face, and semantic vision checks still require manual review. Category placeholder photos are recorded separately and are not counted as exact product matches.

## Current implementation notes
- Customer store catalogue cards use saved item URLs and pack-option URLs; partner catalogue rows now render the stored master image instead of the old empty emoji-art stub.
- Food menu cards and extras now use stored thumbnail/image URLs. A failed or missing URL shows a neutral unavailable-photo surface, never an emoji.
- Image regression checks cover all six table names, photo-only card rendering, manual protection, normalized variants, report generation, and existing-image reuse.
- A successful offline dry run proves script startup and sample handling only. It does **not** prove production image coverage or live Storage writes.
