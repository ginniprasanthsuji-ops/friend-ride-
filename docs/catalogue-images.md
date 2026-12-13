# FRIEND RIDE catalogue images

## Diagnosis
Production check on 2026-12-13: master catalogue 2,070/2,070 missing image URLs; partner catalogue 1,400/1,407 missing. The existing Edge Function queried Google Custom Search image results (not an allowed source) and used the wrong food table name `food_items` instead of `fr_food_items`. The UI used emoji fallback markup and a page-load Google image lookup.

## Storage and sources
The pipeline stores WebP originals and 150px thumbnails in the existing Supabase Storage bucket named `catalogue-images` (create a public CDN bucket and matching read policy before running if it does not exist). Source priority: Open Food Facts, configured Pexels/Pixabay/Unsplash official APIs, then Wikimedia Commons. No image-search API is called by the UI. Manual images are protected by `image_status=manual`.

## Run
```bash
npm install --save-dev sharp @supabase/supabase-js
export SUPABASE_URL='https://YOUR_PROJECT.supabase.co'
export SUPABASE_SERVICE_ROLE_KEY='YOUR_SERVICE_ROLE_KEY'
node scripts/build-catalogue-images.mjs --dry-run
node scripts/build-catalogue-images.mjs --category 'Grocery & Kirana' --limit 100
node scripts/build-catalogue-images.mjs
node --test scripts/catalogue-images.test.mjs
```
Optional env keys: `PEXELS_API_KEY`, `PIXABAY_API_KEY`, `UNSPLASH_ACCESS_KEY`. Never commit secrets. Flags: `--category NAME`, `--limit N`, `--force`, `--dry-run`. Reports: `reports/catalogue-images/catalogue-images.json` and `.csv`.

Rows with no defensible licensed match are reported as `needs_review`; don't misrepresent them as real item photos. This run environment did not provide stock API keys or image-generation credentials.
