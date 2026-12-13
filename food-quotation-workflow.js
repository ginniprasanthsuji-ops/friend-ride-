/* FRIEND RIDE food quotation customer + restaurant workspace */
(function(){
'use strict';
const $=id=>document.getElementById(id), db=()=>window.supabaseClientForFood;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));\nconst photoTag=(url,name,size=56)=>url?'<img loading="lazy" decoding="async" width="'+size+'" height="'+size+'" src="'+esc(url)+'" alt="'+esc(name)+'" style="width:'+size+'px;height:'+size+'px;object-fit:cover;border-radius:9px" onerror="this.onerror=null;this.style.display=\\'none\\';this.parentElement.classList.add(\\'photo-unavailable\\')">':'<span class="photo-unavailable" role="img" aria-label="'+esc(name)+' image unavailable" style="display:inline-block;width:'+size+'px;height:'+size+'px;border-radius:9px"></span>';
let host=null,restaurantId=null,restaurantName='';
function message(s){const n=$('frFoodQuoteStatus');if(n)n.textContent=s;}
function ensure(){
 const card=$('food')&&$('food').querySelector('.card');if(!card)return false;const ordersCard=$('orders')&&$('orders').querySelector('.card');if(ordersCard&&!$('frFoodOrdersQuoteWorkspace')){const ordersPanel=document.createElement('section');ordersPanel.id='frFoodOrdersQuoteWorkspace';ordersPanel.style.cssText='margin-top:16px;border-top:1px solid #e2e8f0;padding-top:14px';ordersPanel.innerHTML='<h3>🍽️ Food quotations</h3><div id="frFoodOrdersQuoteList" class="notice">Loading food quotations…</div>';ordersCard.appendChild(ordersPanel);}
 if($('frFoodQuoteWorkspace'))return true;
 const el=document.createElement('section');el.id='frFoodQuoteWorkspace';el.style.cssText='margin-top:18px;border-top:1px solid #e2e8f0;padding-top:16px';
 el.innerHTML='<h3>My quotations</h3><div id="frFoodCustomerQuotes" class="notice">Loading your quotations…</div><div id="frFoodRestaurantQuotes" style="margin-top:16px"></div><div id="frFoodQuoteStatus" class="notice" role="status" style="margin-top:10px"></div>';
 card.appendChild(el);host=el;return true;
}
async function getRestaurant(){
 restaurantId=null;restaurantName='';
 const u=window.currentUser;if(!u||!u.id)return;
 const {data,error}=await db().from('fr_restaurants').select('id,restaurant_name').eq('owner_id',u.id).eq('approval_status','approved').maybeSingle();
 if(error&&error.code!=='PGRST116')throw error;
 if(data){restaurantId=data.id;restaurantName=data.restaurant_name;}
}
async function loadCustomer(){
 const box=$('frFoodCustomerQuotes'),ordersBox=$('frFoodOrdersQuoteList'),boxes=[box,ordersBox].filter(Boolean),u=window.currentUser;if(!boxes.length)return;
 if(!u||!u.id){boxes.forEach(b=>b.textContent='Sign in to view quotations.');return;}
 const {data,error}=await db().from('quotation_request').select('id,status,created_at,restaurant_id,delivery_address,customer_note,food_order_id').eq('customer_id',u.id).order('created_at',{ascending:false}).limit(30);
 if(error)throw error;
 if(!data||!data.length){boxes.forEach(b=>b.textContent='No quotation requests yet.');return;}
 let out='';
 for(const q of data){
  const [{data:resp,error:re},{data:items,error:ie}]=await Promise.all([
   db().from('quotation_response').select('id,total,delivery_charge,packing_charge,valid_until,status,restaurant_id,restaurant_note').eq('quotation_id',q.id).maybeSingle(),
   db().from('quotation_items').select('id,display_name,qty,portion,spice,addons,note').eq('quotation_id',q.id).order('created_at')
  ]);
  if(re)throw re;if(ie)throw ie;
  let shop='Restaurant';
  if(q.restaurant_id){const r=await db().from('fr_restaurants').select('restaurant_name').eq('id',q.restaurant_id).maybeSingle();if(r.data)shop=r.data.restaurant_name;}
  let priceRows='';
  if(resp){
   const {data:ri,error:rerr}=await db().from('quotation_response_items').select('quotation_item_id,item_price,addon_prices,is_available,line_total').eq('response_id',resp.id);
   if(rerr)throw rerr;
   priceRows=(items||[]).map(it=>{
    const p=(ri||[]).find(x=>x.quotation_item_id===it.id),addons=Array.isArray(it.addons)?it.addons:[];
    const addonText=addons.length?'<small>Add-ons: '+esc(addons.join(', '))+'</small>':'';
    const addonSum=p&&p.addon_prices?Object.values(p.addon_prices).reduce((n,v)=>n+Number(v||0),0):0;const itemBase=p?Number(p.item_price||0)*Number(it.qty||0):0;return '<div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #e5e7eb;padding:9px 0"><div style="display:flex;gap:9px;align-items:flex-start">'+photoTag(imageMap.get(it.display_name),it.display_name,52)+'<div><b>'+esc(it.display_name)+'</b><small style="display:block">Qty '+it.qty+(it.portion?' · '+esc(it.portion):'')+(it.spice?' · '+esc(it.spice):'')+'</small>'+addonText+(it.note?'<small style="display:block">Note: '+esc(it.note)+'</small>':'')+'</div><div style="text-align:right;white-space:nowrap">'+(!p||!p.is_available?'<b style="color:#b42318">Unavailable</b>':'<small style="display:block">Item: ₹'+itemBase.toFixed(2)+'</small><small style="display:block">Add-ons: ₹'+(addonSum*Number(it.qty||0)).toFixed(2)+'</small><b>₹'+Number(p.line_total).toFixed(2)+'</b>')+'</div></div>';
   }).join('');
  }else{
   priceRows=(items||[]).map(it=>'<div style="display:flex;gap:9px;align-items:center;padding:7px 0;border-bottom:1px solid #e5e7eb">'+photoTag(imageMap.get(it.display_name),it.display_name,48)+'<div><b>'+esc(it.display_name)+'</b> · Qty '+it.qty+'</div></div>').join('');
  }
  out+='<article class="card" style="margin:10px 0;padding:13px;border:1px solid #dbe5ef;border-radius:14px"><b>'+esc(shop)+'</b><small style="display:block;color:#64748b">Request '+esc(q.id.slice(0,8))+' · '+esc(q.status.toUpperCase())+'</small>'+priceRows+(resp?'<div style="padding-top:10px"><div>Delivery: ₹'+Number(resp.delivery_charge).toFixed(2)+'</div><div>Packing: ₹'+Number(resp.packing_charge).toFixed(2)+'</div><b style="display:block;font-size:18px;margin-top:6px">Quote total: ₹'+Number(resp.total).toFixed(2)+'</b><small>Valid until '+new Date(resp.valid_until).toLocaleString()+'</small>'+(resp.restaurant_note?'<p>'+esc(resp.restaurant_note)+'</p>':'')+(resp.status==='quoted'?'<div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap"><button class="btn purple" data-quote-action="accept" data-quote="'+q.id+'">Accept quote</button><button class="btn light" data-quote-action="modify" data-quote="'+q.id+'">Ask to modify</button><button class="btn light" data-quote-action="reject" data-quote="'+q.id+'">Reject</button></div>':(resp.status==='accepted'?'<button class="btn purple" data-quote-pay="'+q.id+'">Proceed to payment</button>':'<small>Quote status: '+esc(resp.status)+'</small>'))+'</div>':'<div class="notice" style="margin-top:8px">Waiting for restaurant quotation.</div>')+'</article>';
 }
 boxes.forEach(b=>b.innerHTML=out);
}
async function loadRestaurant(){
 const box=$('frFoodRestaurantQuotes');if(!box)return;
 if(!restaurantId){box.innerHTML='';return;}
 const {data:reqs,error}=await db().from('quotation_request').select('id,status,created_at,delivery_address,customer_note').eq('restaurant_id',restaurantId).in('status',['requested']).order('created_at',{ascending:true}).limit(50);
 if(error)throw error;
 let out='<h3>Restaurant quotation inbox · '+esc(restaurantName)+'</h3>';
 if(!reqs||!reqs.length){box.innerHTML=out+'<div class="notice">No quotation requests waiting.</div>';return;}
 for(const q of reqs){
  const {data:items,error:ie}=await db().from('quotation_items').select('id,display_name,qty,portion,spice,addons,note').eq('quotation_id',q.id).order('created_at');
  if(ie)throw ie;
  let lines=(items||[]).map(it=>{
   const addon=Array.isArray(it.addons)?it.addons:[];
   return '<div style="display:flex;gap:9px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #e5e7eb">'+photoTag(imageMap.get(it.display_name),it.display_name,52)+'<div><b>'+esc(it.display_name)+'</b> · Qty '+it.qty+(it.portion?' · '+esc(it.portion):'')+(it.spice?' · '+esc(it.spice):'')+(it.note?'<small style="display:block">Note: '+esc(it.note)+'</small>':'')+(addon.length?'<small style="display:block">Requested add-ons: '+esc(addon.join(', '))+'</small>':'')+'<div class="row" style="gap:7px;margin-top:7px"><label style="flex:1">Item price<input type="number" min="0" step="0.01" data-price="'+it.id+'" value="0" style="width:100%"></label><label style="display:flex;align-items:center;gap:5px"><input type="checkbox" data-unavailable="'+it.id+'" style="width:auto"> Unavailable</label></div>'+addon.map(a=>'<label style="display:inline-block;margin:5px 8px 0 0;font-size:12px">'+esc(a)+' price<input type="number" min="0" step="0.01" data-addon="'+it.id+'" data-addon-name="'+esc(a)+'" value="0" style="width:88px;display:block"></label>').join('')+'</div></div>';
  }).join('');
  out+='<article class="card" data-quote-card="'+q.id+'" style="margin:10px 0;padding:13px;border:1px solid #dbe5ef;border-radius:14px"><b>Request '+esc(q.id.slice(0,8))+'</b><small style="display:block;color:#64748b">'+new Date(q.created_at).toLocaleString()+'</small><p>Delivery: '+esc(q.delivery_address||'Not supplied')+'</p>'+lines+'<div class="row" style="gap:8px;margin-top:10px"><label style="flex:1">Delivery charge<input data-delivery type="number" min="0" step="0.01" value="0" style="width:100%"></label><label style="flex:1">Packing charge<input data-packing type="number" min="0" step="0.01" value="0" style="width:100%"></label></div><label>Quote valid (hours)<input data-valid type="number" min="1" max="168" value="24" style="width:100%"></label><label>Restaurant note<textarea data-note maxlength="500" style="width:100%"></textarea></label><button class="btn purple" data-send-quote="'+q.id+'">Send quotation</button></article>';
 }
 box.innerHTML=out;
}
async function refresh(){if(!ensure())return;try{await getRestaurant();await Promise.all([loadCustomer(),loadRestaurant()]);}catch(e){message('Could not load quotations: '+(e.message||e));}}
async function action(id,act){
 let note='';
 if(act==='modify'){note=prompt('What should the restaurant change?')||'';if(!note.trim())return;}
 const {data,error}=await db().rpc('fr_food_customer_quote_action',{p_quotation_id:id,p_action:act,p_note:note});
 if(error)throw error;
 message(act==='accept'?'Quote accepted. Payment must be completed next; no payment has been taken.':act==='reject'?'Quote rejected.':'Modification request sent back to the restaurant.');
 await refresh();
}
async function proceedToPayment(id,card){
 const {data,error}=await db().rpc('fr_food_quote_proceed_to_payment',{p_quotation_id:id});
 if(error)throw error;
 const panel=document.createElement('div');panel.className='notice';panel.style.marginTop='10px';
 const amount=Number(data.total_amount||0).toFixed(2),upi=data.upi_id||'',qr=data.qr_code_path||'';
 let qrHtml='';
 if(qr){const signed=await db().storage.from('partner-qr').createSignedUrl(qr,300);if(!signed.error&&signed.data?.signedUrl)qrHtml='<img alt="Restaurant payment QR" src="'+esc(signed.data.signedUrl)+'" style="display:block;width:min(220px,100%);margin:10px auto;background:#fff;padding:8px;border-radius:12px">';}
 const upiLink=upi?'upi://pay?pa='+encodeURIComponent(upi)+'&am='+encodeURIComponent(amount)+'&cu=INR&tn='+encodeURIComponent('Food order '+data.order_number):'';
 panel.innerHTML='<b>Food order #'+esc(data.order_number)+'</b><p>Payable amount: ₹'+amount+'</p>'+qrHtml+(upi?'<p>UPI ID: <b>'+esc(upi)+'</b></p><button class="btn light" type="button" data-copy-upi="'+esc(upi)+'">Copy UPI ID</button>':'')+(upiLink?'<a class="btn purple" style="display:block;text-align:center;margin:8px 0;text-decoration:none" href="'+esc(upiLink)+'">Open UPI app</a>':'')+'<label>UPI Transaction ID / UTR</label><input data-food-utr maxlength="120" placeholder="Enter transaction reference"><button class="btn purple" data-submit-food-utr="'+esc(data.order_id)+'" style="margin-top:8px">Submit payment reference</button><small style="display:block;margin-top:8px">Payment remains pending until restaurant verification.</small>';
 card.appendChild(panel);
}
async function sendQuote(id,card){
 const items=await db().from('quotation_items').select('id').eq('quotation_id',id);
 if(items.error)throw items.error;
 const payload=items.data.map(it=>{
  const price=Number(card.querySelector('[data-price="'+it.id+'"]').value);
  const unavailable=card.querySelector('[data-unavailable="'+it.id+'"]').checked;
  const addonPrices={};card.querySelectorAll('[data-addon="'+it.id+'"]').forEach(el=>addonPrices[el.dataset.addonName]=Number(el.value));
  return {quotation_item_id:it.id,item_price:price,addon_prices:addonPrices,is_available:!unavailable};
 });
 const delivery=Number(card.querySelector('[data-delivery]').value||0),packing=Number(card.querySelector('[data-packing]').value||0),hours=Number(card.querySelector('[data-valid]').value||24);
 const {data,error}=await db().rpc('fr_food_send_quote',{p_quotation_id:id,p_items:payload,p_delivery_charge:delivery,p_packing_charge:packing,p_valid_hours:hours,p_restaurant_note:card.querySelector('[data-note]').value});
 if(error)throw error;
 message('Quotation sent successfully.');await refresh();
}
document.addEventListener('click',async e=>{
 const pay=e.target.closest('[data-quote-pay]');if(pay){pay.disabled=true;try{await proceedToPayment(pay.dataset.quotePay,pay.closest('article'));message('Order created from accepted quotation. Submit your UTR after payment.');}catch(err){message('Could not start payment: '+(err.message||err));pay.disabled=false;}return;}
 const copy=e.target.closest('[data-copy-upi]');if(copy){try{await navigator.clipboard.writeText(copy.dataset.copyUpi);message('UPI ID copied.');}catch(_){message('Copy unavailable; select the UPI ID manually.');}return;}
 const utr=e.target.closest('[data-submit-food-utr]');if(utr){const card=utr.closest('article'),ref=card.querySelector('[data-food-utr]')?.value.trim();if(!ref){message('Enter UTR / transaction reference.');return;}utr.disabled=true;try{const {error}=await db().rpc('fr_customer_submit_food_payment_reference',{p_order_id:utr.dataset.submitFoodUtr,p_payment_reference:ref});if(error)throw error;message('Payment reference submitted. Waiting for restaurant verification.');await refresh();}catch(err){message('Payment reference failed: '+(err.message||err));utr.disabled=false;}return;}
 const a=e.target.closest('[data-quote-action]');if(a){a.disabled=true;try{await action(a.dataset.quote,a.dataset.quoteAction);}catch(err){message(err.message||String(err));a.disabled=false;}return;}
 const s=e.target.closest('[data-send-quote]');if(s){s.disabled=true;try{await sendQuote(s.dataset.sendQuote,s.closest('[data-quote-card]'));}catch(err){message('Could not send quotation: '+(err.message||err));s.disabled=false;}}
});
window.frFoodQuoteRefresh=refresh;
const old=window.frFoodMasterOpen;
window.frFoodMasterOpen=function(){if(old)old();setTimeout(refresh,300);};
document.addEventListener('DOMContentLoaded',()=>setTimeout(refresh,500));
})();
