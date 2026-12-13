import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

function normalized(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*(?:kg|kgs?|g|gm|gms|grams?|ltr|litres?|liters?|ml|packets?|packs?)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

async function findImage(productName: string, foodDish = false) {
  const apiKey = Deno.env.get("GOOGLE_CSE_API_KEY");
  const cx = Deno.env.get("GOOGLE_CSE_CX");
  if (apiKey && cx) {
    const url = new URL("https://www.googleapis.com/customsearch/v1");
    url.searchParams.set("key", apiKey);
    url.searchParams.set("cx", cx);
    url.searchParams.set("q", foodDish ? productName + " Indian food dish restaurant photo" : productName + " India packet");
    url.searchParams.set("searchType", "image");
    url.searchParams.set("num", "5");
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    if (response.ok) {
      const payload = await response.json();
      const item = (payload.items || []).find((x: any) => /^https?:\/\//i.test(x.link || ""));
      if (item?.link) return { url: item.link, source: "google_custom_search_image" };
    }
  }

  if (foodDish) {
    // Public Wikimedia Commons image search: no paid key required for food photography.
    const commons = new URL("https://commons.wikimedia.org/w/api.php");
    commons.searchParams.set("action", "query");
    commons.searchParams.set("generator", "search");
    commons.searchParams.set("gsrsearch", 'filetype:bitmap "' + productName + '" Indian food dish');
    commons.searchParams.set("gsrnamespace", "6");
    commons.searchParams.set("gsrlimit", "8");
    commons.searchParams.set("prop", "imageinfo");
    commons.searchParams.set("iiprop", "url");
    commons.searchParams.set("iiurlwidth", "640");
    commons.searchParams.set("format", "json");
    commons.searchParams.set("origin", "*");
    const response = await fetch(commons, { headers: { "Accept": "application/json", "User-Agent": "FRIEND-RIDE-Food-Catalogue/1.0" } });
    if (!response.ok) return null;
    const payload = await response.json();
    const pages = Object.values(payload.query?.pages || []) as any[];
    const expected = normalized(productName);
    const tokens = expected.split(" ").filter((x: string) => x.length > 2);
    const ranked = pages.map((p: any) => {
      const title = normalized(p.title || "");
      const score = tokens.reduce((n: number, token: string) => n + (title.includes(token) ? 1 : 0), 0);
      return { page: p, score };
    }).filter((x: any) => x.score >= Math.max(1, Math.ceil(tokens.length * 0.5)))
      .sort((a: any, b: any) => b.score - a.score);
    const chosen = ranked[0]?.page;
    const imageUrl = chosen?.imageinfo?.[0]?.thumburl || chosen?.imageinfo?.[0]?.url;
    if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
      return { url: imageUrl, source: "wikimedia_commons" };
    }
    return null;
  }

  const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  url.searchParams.set("search_terms", productName + " India packet");
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "10");
  url.searchParams.set("fields", "product_name,image_front_url,brands,code");
  const response = await fetch(url, { headers: { "User-Agent": "FRIEND-RIDE-CatalogueImageCache/1.0 (support@friendride.in)" } });
  if (!response.ok) return null;
  const payload = await response.json();
  const expected = normalized(productName);
  const products = (payload.products || []).filter((p: any) => p.image_front_url);
  const exact = products.find((p: any) => {
    const name = normalized(p.product_name || "");
    return name.includes(expected) || expected.includes(name);
  });
  const item = exact || products[0];
  return item?.image_front_url ? { url: item.image_front_url, source: "open_food_facts" } : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Supabase environment is incomplete" }, 500);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Authentication required" }, 401);
  const authClient = createClient(supabaseUrl, anonKey);
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

  let body: any = {};
  try { body = await req.json(); } catch (_) {}
  // Search mode: return one Google Image Search result for the currently searched product.
  if (typeof body.query === "string" && body.query.trim()) {
    const q = body.query.trim().slice(0, 100);
    const match = await findImage(q);
    if (!match) return json({ ok: false, error: "No Google product image found. Configure GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX." }, 404);
    return json({ ok: true, query: q, image_url: match.url, source: match.source });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError || String(profile?.role || "").toLowerCase() !== "admin") {
    return json({ error: "Admin role required" }, 403);
  }
  const limit = Math.max(1, Math.min(100, Number(body.limit) || 30));
  const results: any[] = [];
  const failures: any[] = [];

  for (const table of ["fr_catalogue_master_items", "fr_partner_catalogue_items", "food_items"]) {
    const isFood = table === "food_items";
    const selectFields = isFood ? "id,name,image_url" : "id,item_name,normalized_name,image_url";
    const { data: rows, error } = await admin.from(table)
      .select(selectFields)
      .or("image_url.is.null,image_url.eq.")
      .limit(limit);
    if (error) { failures.push({ table, error: error.message }); continue; }
    const groups = new Map<string, any[]>();
    for (const row of rows || []) {
      const itemName = isFood ? row.name : row.item_name;
      const key = isFood ? normalized(itemName || "") : row.normalized_name || normalized(itemName || "");
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ ...row, __itemName: itemName });
    }
    for (const [key, items] of groups) {
      try {
        const match = await findImage(items[0].__itemName || key, isFood);
        if (!match) { results.push({ table, key, status: "not_found" }); continue; }
        const ids = items.map(x => x.id);
        const updateValues = isFood ? { image_url: match.url } :
          { image_url: match.url, image_source: match.source, image_cached_at: new Date().toISOString() };
        const { error: updateError } = await admin.from(table).update(updateValues).in("id", ids);
        if (updateError) failures.push({ table, key, error: updateError.message });
        else results.push({ table, key, status: "cached", url: match.url, count: ids.length });
      } catch (error) { failures.push({ table, key, error: String(error) }); }
    }
  }

  return json({ ok: failures.length === 0, processed: results.length, results, failures });
});
