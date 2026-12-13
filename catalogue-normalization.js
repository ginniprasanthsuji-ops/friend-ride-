/* Shared catalogue product-name normalization and defensive grouping. */
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.FRCatalogue=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function normalizeName(value){
    let s=String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    s=s.replace(/\b(?:bag|pouch|packet|packets|pack|packs|sachet|sachets|box|boxes|bottle|bottles)\s*$/g,' ');
    s=s.replace(/\b(?:pavu|paavu|pav|quarter|one\s+fourth|half)\s*(?:of\s*)?(?:kg|kilo(?:gram)?s?)?\b/g,' ');
    s=s.replace(/\b(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*(?:kg|kgs?|kilo(?:gram)?s?|g|gm|gms|gram(?:s)?|ltr|lit(?:re|er)s?|ml|millilit(?:re|er)s?|pcs?|pieces?|packets?|packs?|dozen)\b/g,' ');
    s=s.replace(/\b(?:bag|pouch|packet|packets|pack|packs|sachet|sachets|box|boxes|bottle|bottles)\s*$/g,' ');
    s=s.replace(/\b(?:pack|packet|packets|packs|pouch|pouches|sachet|sachets)\s*(?:of\s*)?\d+\b/g,' ');
    s=s.replace(/\b\d+\s*\/\s*\d+\b/g,' ');
    s=s.replace(/\bsuger\b/g,'sugar');
    s=s.replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
    return s;
  }
  function baseDisplayName(value){
    const s=String(value||'').trim();
    return s
      .replace(/\s+(?:bag|pouch|packet|packets|pack|packs|sachet|sachets|box|boxes|bottle|bottles)\s*$/i,'')
      .replace(/\s*[-–—(]?\s*(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*(?:kg|kgs?|kilo(?:gram)?s?|g|gm|gms|gram(?:s)?|ltr|lit(re|er)s?|ml|millilit(re|er)s?|pcs?|pieces?|packets?|packs?|dozen)\s*\)?\s*$/i,'')
      .replace(/\s*[-–—(]?\s*(?:pavu|paavu|pav|quarter|half)\s*(?:kg|kilo(?:gram)?s?)?\s*\)?\s*$/i,'')
      .replace(/\s+/g,' ').trim()||s;
  }
  function groupRows(rows){
    const groups=new Map();
    (rows||[]).forEach(row=>{
      const name=row.item_name||row.name||'';
      const category=String(row.category||'').trim();
      const key=category.toLowerCase()+'|'+normalizeName(name);
      if(!normalizeName(name))return;
      const option={
        catalogue_item_id:row.catalogue_item_id||row.id||null,
        master_id:row.master_id||null,
        label:String(row.pack_label||row.unit||row.pack_size||'').trim()||baseDisplayName(name),
        unit:row.unit||'',
        price_paise:row.price_paise??row.pricePaise??null,
        offer_price_paise:row.offer_price_paise??row.offerPaise??null,
        image_url:row.image_url||row.imageUrl||''
      };
      if(!groups.has(key)){
        groups.set(key,{...row,item_name:baseDisplayName(name),name:baseDisplayName(name),category,pack_options:[]});
      }
      const group=groups.get(key);
      const supplied=Array.isArray(row.pack_options)&&row.pack_options.length?row.pack_options:[option];
      supplied.forEach(p=>{
        const candidate={
          catalogue_item_id:p.catalogue_item_id||null,
          master_id:p.master_id||null,
          label:String(p.label||p.unit||baseDisplayName(name)).trim(),
          unit:p.unit||'',
          price_paise:p.price_paise??null,
          offer_price_paise:p.offer_price_paise??null,
          image_url:p.image_url||''
        };
        const identity=String(candidate.catalogue_item_id||candidate.master_id||candidate.label);
        if(!group.pack_options.some(existing=>String(existing.catalogue_item_id||existing.master_id||existing.label)===identity))group.pack_options.push(candidate);
      });
      if(!group.image_url&&!group.imageUrl&&(row.image_url||row.imageUrl)){
        group.image_url=row.image_url||row.imageUrl;
      }
    });
    return [...groups.values()].map(g=>({...g,pack_options:g.pack_options.sort((a,b)=>a.label.localeCompare(b.label))}));
  }
  return {normalizeName,baseDisplayName,groupRows};
});
