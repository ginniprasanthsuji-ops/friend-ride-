# FRIEND RIDE catalogue images

## Diagnosis
Production check on 2026-12-13: master catalogue 2,070/2,070 missing image URLs; partner catalogue 1,400/1,407 missing. The previous UI/Edge Function path queried Google Custom Search image results (not an allowed source); the function's earlier implementation also used a wrong food table name. The current page renderer no longer needs runtime search. The UI used emoji fallback markup and a page-load Google image lookup.

## Storage and sources
The pipeline stores WebP originals and 150px thumbnails in the Supabase Storage bucket `catalogue-images`, which was created as a public-read, service-role-write bucket with a one-year cache policy. Source priority: Open Food Facts (product photos CC BY-SA 3.0), configured Pexels/Pixabay/Unsplash official APIs, then Wikimedia Commons. Stock results are screened by title/alt/tag relevance before processing. No image-search API is called by the UI. Manual images are protected by `image_status=manual`.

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

If an item-specific match is unavailable, the pipeline tries a category-specific Wikimedia Commons photo and marks it `placeholder`; items with no defensible licensed item or category photo remain `needs_review`. Do not misrepresent category photos as exact item photos. This run environment did not provide stock API keys or image-generation credentials.
