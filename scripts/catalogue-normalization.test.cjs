const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeName,groupRows}=require('../catalogue-normalization.js');

test('sugar with four pack-size variants returns exactly one catalogue product',()=>{
  const rows=[
    {id:'1',item_name:'Sugar 1 kg',category:'Grocery',unit:'1 kg'},
    {id:'2',item_name:'Sugar 1/4 kg',category:'Grocery',unit:'250 g'},
    {id:'3',item_name:'Sugar 2 kg',category:'Grocery',unit:'2 kg'},
    {id:'4',item_name:'Sugar 10 kg',category:'Grocery',unit:'10 kg'}
  ];
  const result=groupRows(rows);
  assert.equal(result.length,1);
  assert.equal(result[0].item_name,'Sugar');
  assert.equal(result[0].pack_options.length,4);
});

test('normalizes fractions, pavu, compact units, case, spacing and common spelling',()=>{
  const names=['SUGAR 1/4 kg','sugar 250g',' Sugar   1 kg ','suger 2 KG','Sugar pavu kg'];
  assert.ok(names.every(x=>normalizeName(x)==='sugar'));
});

test('keeps genuinely different products separate and isolates categories',()=>{
  const result=groupRows([
    {id:'1',item_name:'Brown Sugar 1 kg',category:'Grocery'},
    {id:'2',item_name:'White Sugar 500 g',category:'Grocery'},
    {id:'3',item_name:'Sugar 1 kg',category:'Bakery'}
  ]);
  assert.equal(result.length,3);
});

test('database catalogue endpoints group pack variants and expose cached image fields',()=>{
  const fs=require('node:fs');
  const sql=fs.readFileSync('supabase/migrations/20261213110000_catalogue_grouping_and_image_cache.sql','utf8');
  const html=fs.readFileSync('index.html','utf8');
  const edge=fs.readFileSync('supabase/functions/catalogue-image-enrich/index.ts','utf8');
  assert.match(sql,/fr_customer_list_partner_catalogue_grouped/);
  assert.match(sql,/fr_customer_list_master_catalogue_grouped/);
  assert.match(sql,/partition by c\.category,c\.normalized_name/);
  assert.match(sql,/partition by m\.category,m\.normalized_name/);
  assert.match(sql,/image_cached_at/);
  assert.match(html,/fr_customer_list_partner_catalogue_grouped/);
  assert.match(html,/fr_customer_list_master_catalogue_grouped/);
  assert.match(html,/loading="lazy"/);
  assert.match(html,/onerror="this\.hidden=true/);
  assert.match(edge,/GOOGLE_CSE_API_KEY/);
  assert.match(edge,/searchType/);
  assert.match(edge,/openfoodfacts\.org/);
});
