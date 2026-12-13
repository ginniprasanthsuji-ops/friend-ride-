(function(){
'use strict';
const db=()=>window.supabaseClientForFood?window.supabaseClientForFood():window.sb;
const user=()=>window.currentUser;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rupees=p=>'₹'+(Number(p||0)/100).toFixed(2);
function ensure(){
 const orders=$('orders');
 if(orders&&!$('frUniversalCustomerQuotes')){
  const card=document.createElement('div');card.className='card';card.innerHTML='<h3>Quotation Requests</h3><p class="muted">Catalogue, written lists, photos and phone bookings in one place.</p><button class="btn light" type="button" id="frUQCustomerRefresh">↻ Refresh quotations</button><div id="frUniversalCustomerQuotes" class="notice">Your quotations will appear here.</div>';
  const market=$('frCustomerMarketOrders');if(market&&market.parentElement)market.parentElement.after(card);else orders.appendChild(card);
  $('frUQCustomerRefresh').onclick=customerLoad;
 }
 const partner=$('partnerOrders');
 if(partner&&!$('frUniversalPartnerQuotes')){
  const card=document.createElement('div');card.className='card';card.innerHTML='<h3>Universal Quotations – Partner</h3><p class="muted">Accept the request, price every item, mark unavailable items, then send the quotation.</p><button class="btn light" type="button" id="frUQPartnerRefresh">↻ Refresh quotations</button><div id="frUniversalPartnerQuotes" class="notice">Assigned quotation requests will appear here.</div>';
  partner.appendChild(card);$('frUQPartnerRefresh').onclick=partnerLoad;
 }
}
async function customerLoad(){
 const el=$('frUniversalCustomerQuotes');if(!el)return;
 if(!user()?.id){el.textContent='Customer login required.';return;}
 el.textContent='Loading quotations…';
 try{
  const c=db();const {data,error}=await c.from('fr_universal_quotation_requests').select('id,category_name,source,status,delivery_address,customer_note,created_at,updated_at,partner_id').eq('customer_id',user().id).neq('status','draft').order('updated_at',{ascending:false}).limit(100);
  if(error)throw error;if(!data?.length){el.innerHTML='<div class="empty-state">No quotation requests yet.</div>';return;}
  const cards=await Promise.all(data.map(async q=>{
   const [lr,pr,vr,tr]=await Promise.all([
    c.from('fr_universal_quotation_lines').select('id,source,raw_text,qty_text,partner_price_paise,status,partner_note,position').eq('quotation_id',q.id).order('position'),
    c.from('fr_universal_quotation_photos').select('storage_key,position').eq('quotation_id',q.id).order('position'),
    c.from('fr_universal_quotation_versions').select('version_number,snapshot,created_at').eq('quotation_id',q.id).order('version_number',{ascending:false}).limit(5),
    c.from('fr_universal_quotation_photo_totals').select('amount_paise').eq('quotation_id',q.id).maybeSingle()
   ]);
   if(lr.error)throw lr.error;
   const lines=lr.data||[], subtotal=lines.filter(x=>['priced','substituted','added_by_partner'].includes(x.status)).reduce((a,x)=>a+Number(x.partner_price_paise||0),0),total=subtotal+Number(tr.data?.amount_paise||0);
   const lineHtml=lines.map(x=>'<div class="listrow"><span>'+esc(x.raw_text)+' <small>'+esc(x.qty_text||'')+'</small><br><small>'+esc(x.status)+' '+esc(x.partner_note||'')+'</small></span><b>'+(x.partner_price_paise==null?(x.status==='unavailable'?'Unavailable':'Pending'):rupees(x.partner_price_paise))+'</b></div>').join('');const photoHtml=(await Promise.all((pr.data||[]).map(async p=>{const {data:u}=await c.storage.from('fr-universal-quotation-photos').createSignedUrl(p.storage_key,300);return u?.signedUrl?'<img src="'+esc(u.signedUrl)+'" alt="Customer list photo" style="width:112px;height:112px;object-fit:cover;border-radius:10px;margin:5px">':'';}))).join('');
   const actions=q.status==='quoted'?'<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn purple" data-quote-action="accept" data-id="'+q.id+'">Accept</button><button class="btn light" data-quote-action="reject" data-id="'+q.id+'">Reject</button><button class="btn light" data-quote-action="modify" data-id="'+q.id+'">Ask to modify</button></div>':'';
   const history=(vr.data||[]).map(v=>'<small>Version '+v.version_number+' · '+esc(v.created_at)+' · '+esc(v.snapshot?.customer_action||v.snapshot?.status||'Quotation update')+'</small>').join('<br>');
   return '<article class="card" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>'+esc(q.category_name)+' · '+esc(q.source)+'</b><span class="pill">'+esc(q.status)+'</span></div><small>Request '+q.id.slice(0,8)+' · '+esc(q.created_at)+'</small><p>'+esc(q.delivery_address||'Address not set')+'</p>'+photoHtml+lineHtml+(q.status==='quoted'?'<hr><div class="listrow"><b>Quotation total</b><b>'+rupees(total)+'</b></div>':'')+'<p class="muted">'+esc(q.customer_note||'')+'</p>'+actions+(history?'<details><summary>Quotation history</summary>'+history+'</details>':'')+'</article>';
  }));
  el.innerHTML=cards.join('');
  el.querySelectorAll('[data-quote-action]').forEach(b=>b.onclick=async()=>{let message='';if(b.dataset.quoteAction==='modify'){message=prompt('Tell the partner what you want changed:')||'';if(!message.trim())return;}if(b.dataset.quoteAction==='reject'&&!confirm('Reject this quotation?'))return;try{const {data,error}=await db().rpc('fr_customer_universal_quotation_action',{p_request_id:b.dataset.id,p_action:b.dataset.quoteAction,p_message:message});if(error)throw error;alert('Quotation status: '+data);await customerLoad();}catch(e){alert('Could not update quotation: '+(e.message||e));}});
 }catch(e){el.textContent='Quotation load failed: '+(e.message||e);}
}
async function partnerLoad(){
 const el=$('frUniversalPartnerQuotes');if(!el)return;
 if(!user()?.id||window.currentProfile?.role!=='partner'){el.textContent='Approved partner login required.';return;}
 el.textContent='Loading assigned quotations…';
 try{
  const {data,error}=await db().rpc('fr_partner_list_universal_quotations');if(error)throw error;
  if(!data?.length){el.innerHTML='<div class="empty-state">No assigned quotation requests.</div>';return;}
  el.innerHTML=(await Promise.all(data.map(async q=>{
   const lines=Array.isArray(q.lines)?q.lines:[],photos=Array.isArray(q.photos)?q.photos:[];
   const photoHtml=(await Promise.all(photos.map(async p=>{const {data:u}=await db().storage.from('fr-universal-quotation-photos').createSignedUrl(p.storage_key,300);return u?.signedUrl?'<img src="'+esc(u.signedUrl)+'" alt="Customer list photo" style="width:112px;height:112px;object-fit:cover;border-radius:10px;margin:5px">':'';}))).join('');
   const lineHtml=lines.map(l=>'<div class="card" style="padding:10px;margin:7px 0"><b>'+esc(l.raw_text)+'</b> <small>'+esc(l.qty_text||'')+'</small><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><select data-line-status="'+l.id+'"><option value="priced">Available</option><option value="unavailable">Unavailable</option><option value="substituted">Substitute</option></select><input data-line-price="'+l.id+'" type="number" min="0" step="0.01" placeholder="Price ₹" style="max-width:120px"><input data-line-note="'+l.id+'" placeholder="Optional note" style="min-width:120px;flex:1"></div></div>').join('');
   const readLines=lines.map(l=>'<div class="listrow"><span>'+esc(l.raw_text)+' <small>'+esc(l.qty_text||'')+'</small></span><b>'+esc(l.status)+'</b></div>').join('');const quote=q.status==='accepted_by_partner'||q.status==='modification_requested'||q.status==='quoted'?'<div class="fruq-quote-lines">'+lineHtml+'</div><label>Photo list total ₹</label><input type="number" min="0" step="0.01" data-photo-total="'+q.quotation_id+'" value="0"><label>Note to customer</label><input data-partner-note="'+q.quotation_id+'" maxlength="1000" placeholder="Optional note"><button class="btn purple" data-submit-quote="'+q.quotation_id+'">Send quotation</button>':'';
   const respond=q.status==='requested'||q.status==='assigned'?'<div class="row"><button class="btn purple" data-partner-respond="accept" data-id="'+q.quotation_id+'">Accept request</button><button class="btn light" data-partner-respond="reject" data-id="'+q.quotation_id+'">Reject</button></div>':'';
   return '<article class="card" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>'+esc(q.category_name)+' · '+esc(q.source)+'</b><span class="pill">'+esc(q.status)+'</span></div><p>Customer: '+esc(q.customer_name)+' · '+esc(q.customer_phone)+'</p><p>'+esc(q.delivery_address||'')+'</p><p>'+esc(q.customer_note||'')+'</p>'+ (quote?quote:readLines)+ (photos.length?'<p>'+photos.length+' list photo(s) attached. Open private photo previews after signed URL access is enabled.</p>':'')+respond+quote+'</article>';
  }).join('');
  el.querySelectorAll('[data-partner-respond]').forEach(b=>b.onclick=async()=>{if(b.dataset.partnerRespond==='reject'&&!confirm('Reject this request?'))return;try{const {data,error}=await db().rpc('fr_partner_respond_universal_request',{p_request_id:b.dataset.id,p_action:b.dataset.partnerRespond});if(error)throw error;alert('Request: '+data);await partnerLoad();}catch(e){alert(e.message||e);}});
  el.querySelectorAll('[data-submit-quote]').forEach(b=>b.onclick=async()=>{const id=b.dataset.submitQuote,card=b.closest('article'),quotes=[];card.querySelectorAll('[data-line-status]').forEach(sel=>{const lineId=sel.dataset.lineStatus,price=card.querySelector('[data-line-price="'+lineId+'"]').value;quotes.push({line_id:lineId,status:sel.value,price_paise:price===''?null:Math.round(Number(price)*100),partner_note:card.querySelector('[data-line-note="'+lineId+'"]').value});});const photo=Number(card.querySelector('[data-photo-total="'+id+'"]').value||0);if(!Number.isFinite(photo)||photo<0){alert('Enter a valid photo-list total.');return;}try{const {data,error}=await db().rpc('fr_partner_submit_universal_quote',{p_request_id:id,p_lines:quotes,p_photo_total_paise:Math.round(photo*100),p_partner_note:card.querySelector('[data-partner-note="'+id+'"]').value||''});if(error)throw error;alert('Quotation sent. Version '+(data?.version||'saved')+'.');await partnerLoad();}catch(e){alert('Quotation not sent: '+(e.message||e));}});
 }catch(e){el.textContent='Partner quotation load failed: '+(e.message||e);}
}
function refresh(){ensure();if($('frUniversalCustomerQuotes'))customerLoad();if($('frUniversalPartnerQuotes'))partnerLoad();}
window.frUniversalQuotationPortal={refresh,customerLoad,partnerLoad};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(refresh,700));else setTimeout(refresh,700);
window.addEventListener('focus',()=>setTimeout(refresh,300));
const mo=new MutationObserver(()=>{if($('orders')||$('partnerOrders')){ensure();}});if(document.body)mo.observe(document.body,{childList:true,subtree:true});
})();
