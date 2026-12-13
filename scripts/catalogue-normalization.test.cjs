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

test('normalizes fractions, pavu, compact units, case, spaces, pack suffix and common spelling',()=>{
  const names=['SUGAR 1/4 kg','sugar 250g',' Sugar   1 kg ','suger 2 KG','Sugar pavu kg','Sugar 200 g pouch'];
  assert.ok(names.every(x=>normalizeName(x)==='sugar'),names.map(x=>normalizeName(x)).join(', '));
});

test('base display name strips trailing pack descriptors',()=>{
  const result=groupRows([
    {id:'1',item_name:'Bajra Flour - 200 g pouch',category:'Grocery'},
    {id:'2',item_name:'Bajra Flour - 1 kg',category:'Grocery'}
  ]);
  assert.equal(result.length,1);
  assert.equal(result[0].item_name,'Bajra Flour');
});

test('keeps genuinely different products and categories separate',()=>{
  const result=groupRows([
    {id:'1',item_name:'Brown Sugar 1 kg',category:'Grocery'},
    {id:'2',item_name:'White Sugar 500 g',category:'Grocery'},
    {id:'3',item_name:'Sugar 1 kg',category:'Bakery'}
  ]);
  assert.equal(result.length,3);
});
