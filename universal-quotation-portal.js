(function(){
'use strict';
const db=()=>window.supabaseClientForFood||window.sb;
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
  const card=document.createElement('div');card.className='card';card.innerHTML='<h3>Universal Quotations – Partner</h3><p class="muted">Accept the request, price every item, mark unavailable items, then send the quotation.</p><button class="btn light" type="button" id="frUQPartnerRefresh">↻ Refresh quotations</button><div id="frUniversalPartnerQuotes" class="notice">Assigned quotation requests will appear here.</div><h4>☎ Phone bookings assigned by Support</h4><div id="frUniversalPartnerPhone" class="notice">Loading phone bookings…</div>';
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
  const quoteCards=await Promise.all(data.map(async q=>{
   const lines=Array.isArray(q.lines)?q.lines:[],photos=Array.isArray(q.photos)?q.photos:[];
   const photoHtml=(await Promise.all(photos.map(async p=>{const {data:u}=await db().storage.from('fr-universal-quotation-photos').createSignedUrl(p.storage_key,300);return u?.signedUrl?'<img src="'+esc(u.signedUrl)+'" alt="Customer list photo" style="width:112px;height:112px;object-fit:cover;border-radius:10px;margin:5px">':'';}))).join('');
   const lineHtml=lines.map(l=>'<div class="card" style="padding:10px;margin:7px 0"><b>'+esc(l.raw_text)+'</b> <small>'+esc(l.qty_text||'')+'</small><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><select data-line-status="'+l.id+'"><option value="priced">Available</option><option value="unavailable">Unavailable</option><option value="substituted">Substitute</option></select><input data-line-price="'+l.id+'" type="number" min="0" step="0.01" placeholder="Price ₹" style="max-width:120px"><input data-line-note="'+l.id+'" placeholder="Optional note" style="min-width:120px;flex:1"></div></div>').join('');
   const readLines=lines.map(l=>'<div class="listrow"><span>'+esc(l.raw_text)+' <small>'+esc(l.qty_text||'')+'</small></span><b>'+esc(l.status)+'</b></div>').join('');const quote=q.status==='accepted_by_partner'||q.status==='modification_requested'||q.status==='quoted'?'<div class="fruq-quote-lines">'+lineHtml+'</div><div data-partner-added-lines="'+q.quotation_id+'"></div><button type="button" class="btn light" data-add-partner-line="'+q.quotation_id+'">+ Add item</button><label>Photo list total ₹</label><input type="number" min="0" step="0.01" data-photo-total="'+q.quotation_id+'" value="0"><label>Note to customer</label><input data-partner-note="'+q.quotation_id+'" maxlength="1000" placeholder="Optional note"><button class="btn purple" data-submit-quote="'+q.quotation_id+'">Send quotation</button>':'';
   const respond=q.status==='requested'||q.status==='assigned'?'<div class="row"><button class="btn purple" data-partner-respond="accept" data-id="'+q.quotation_id+'">Accept request</button><button class="btn light" data-partner-respond="reject" data-id="'+q.quotation_id+'">Reject</button></div>':'';
   return '<article class="card" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>'+esc(q.category_name)+' · '+esc(q.source)+'</b><span class="pill">'+esc(q.status)+'</span></div><p>Customer: '+esc(q.customer_name)+' · '+esc(q.customer_phone)+'</p><p>'+esc(q.delivery_address||'')+'</p><p>'+esc(q.customer_note||'')+'</p>'+ (quote?quote:readLines)+photoHtml+respond+'</article>';
  }));
  el.innerHTML=quoteCards.join('');
  el.querySelectorAll('[data-partner-respond]').forEach(b=>b.onclick=async()=>{if(b.dataset.partnerRespond==='reject'&&!confirm('Reject this request?'))return;try{const {data,error}=await db().rpc('fr_partner_respond_universal_request',{p_request_id:b.dataset.id,p_action:b.dataset.partnerRespond});if(error)throw error;alert('Request: '+data);await partnerLoad();}catch(e){alert(e.message||e);}});
  el.querySelectorAll('[data-add-partner-line]').forEach(b=>b.onclick=()=>{const id=b.dataset.addPartnerLine,host=el.querySelector('[data-partner-added-lines="'+id+'"]'),row=document.createElement('div');row.className='card';row.style.cssText='padding:8px;margin:6px 0';row.dataset.partnerAdded='1';row.innerHTML='<div class="row"><input data-added-name maxlength="200" placeholder="New item name"><input data-added-price type="number" min="0" step="0.01" placeholder="Price ₹" style="max-width:120px"><button type="button" class="btn light" data-remove-added>✕</button></div>';row.querySelector('[data-remove-added]').onclick=()=>row.remove();host.appendChild(row);});
  el.querySelectorAll('[data-submit-quote]').forEach(b=>b.onclick=async()=>{const id=b.dataset.submitQuote,card=b.closest('article'),quotes=[];card.querySelectorAll('[data-line-status]').forEach(sel=>{const lineId=sel.dataset.lineStatus,price=card.querySelector('[data-line-price="'+lineId+'"]').value;quotes.push({line_id:lineId,status:sel.value,price_paise:price===''?null:Math.round(Number(price)*100),partner_note:card.querySelector('[data-line-note="'+lineId+'"]').value});});let invalidAdded=false;card.querySelectorAll('[data-partner-added]').forEach(row=>{const name=row.querySelector('[data-added-name]').value.trim(),price=row.querySelector('[data-added-price]').value;if(!name||!price||!Number.isFinite(Number(price))||Number(price)<=0){invalidAdded=true;return;}quotes.push({raw_text:name,status:'added_by_partner',price_paise:Math.round(Number(price)*100),qty_text:''});});if(invalidAdded){alert('Enter a valid item name and price for every added item.');return;}const photo=Number(card.querySelector('[data-photo-total="'+id+'"]').value||0);if(!Number.isFinite(photo)||photo<0){alert('Enter a valid photo-list total.');return;}try{const {data,error}=await db().rpc('fr_partner_submit_universal_quote',{p_request_id:id,p_lines:quotes,p_photo_total_paise:Math.round(photo*100),p_partner_note:card.querySelector('[data-partner-note="'+id+'"]').value||''});if(error)throw error;alert('Quotation sent. Version '+(data?.version||'saved')+'.');await partnerLoad();}catch(e){alert('Quotation not sent: '+(e.message||e));}});
 }catch(e){el.textContent='Partner quotation load failed: '+(e.message||e);}
}

async function ensureAgentPanel(){
 const host=window.currentProfile?.role==='admin'?$('adminDashboard'):$('support');if(!host||$('frUniversalAgentPanel'))return;
 let allowed=false;try{const r=await db().rpc('fr_is_universal_booking_agent');if(!r.error)allowed=!!r.data;}catch(_){}
 if(!allowed)return;
 const card=document.createElement('div');card.className='card';card.id='frUniversalAgentPanel';
 card.innerHTML='<h3>☎️ Universal Support Booking Desk</h3><p class="muted">Create phone bookings, assign approved partners, and record UPI receipts with transaction reference.</p><div class="field"><label>Customer registered phone</label><input id="frAgentCustomerPhone" inputmode="tel" placeholder="Customer phone number"></div><div class="field"><label>Customer Profile ID (optional if phone lookup finds one)</label><input id="frAgentCustomerId" placeholder="Customer UUID"></div><div class="row"><div class="field" style="flex:1"><label>Category</label><input id="frAgentCategory" value="Grocery"></div><div class="field" style="flex:1"><label>Category ID</label><input id="frAgentCategoryId" value="grocery"></div></div><div class="field"><label>Approved Partner</label><select id="frAgentPartner"><option value="">Loading approved partners…</option></select></div><div class="field"><label>Delivery address</label><input id="frAgentAddress" placeholder="Customer delivery address"></div><div class="field"><label>Items (one per line, max 100)</label><textarea id="frAgentLines" rows="4" placeholder="Rice 5 kg&#10;Cooking oil 1 litre"></textarea></div><div class="field"><label>Call notes</label><textarea id="frAgentNotes" rows="2"></textarea></div><button class="btn purple" id="frAgentCreate">Create phone booking</button><div id="frAgentCreateStatus" class="notice" role="status"></div><hr><div class="row" style="justify-content:space-between"><b>Phone booking queue</b><button class="btn light" id="frAgentRefresh">↻ Refresh</button></div><div id="frAgentQueue" class="notice">Loading bookings…</div>';
 host.appendChild(card);
 $('frAgentCreate').onclick=agentCreate;$('frAgentRefresh').onclick=agentLoad;
 await agentPartners();await agentLoad();
}

async function partnerPhoneLoad(){
 const el=$('frUniversalPartnerPhone');if(!el)return;
 if(!user()?.id||window.currentProfile?.role!=='partner'){el.textContent='Approved partner login required.';return;}
 el.textContent='Loading assigned phone bookings…';
 try{
  const {data,error}=await db().rpc('fr_partner_list_universal_requests');if(error)throw error;
  if(!data?.length){el.innerHTML='<div class="empty-state">No phone bookings assigned.</div>';return;}
  const cards=await Promise.all(data.map(async b=>{
   const {data:state,error:se}=await db().from('fr_phone_bookings').select('assignment_status,acceptance_deadline').eq('id',b.booking_id).maybeSingle();if(se)throw se;
   const lines=Array.isArray(b.lines)?b.lines.map(x=>'<div class="listrow"><span>'+esc(x.raw_text)+'</span><small>'+esc(x.status||'pending')+'</small></div>').join(''):'';
   const actions=['assigned','reassigned'].includes(state?.assignment_status)?'<div class="row"><button class="btn purple" data-phone-action="accept" data-id="'+esc(b.quotation_id)+'">Accept booking</button><button class="btn light" data-phone-action="reject" data-id="'+esc(b.quotation_id)+'">Reject</button></div>':'';
   return '<article class="card" style="margin:8px 0"><div class="row" style="justify-content:space-between"><b>'+esc(b.category_name)+' · Phone booking</b><span class="pill">'+esc(state?.assignment_status||'assigned')+'</span></div><p>Customer: '+esc(b.customer_name)+' · '+esc(b.customer_phone)+'</p><p>'+esc(b.delivery_address||'')+'</p><small>Call notes: '+esc(b.call_notes||'')+'</small>'+lines+actions+'</article>';
  }));
  el.innerHTML=cards.join('');
  el.querySelectorAll('[data-phone-action]').forEach(btn=>btn.onclick=async()=>{const action=btn.dataset.phoneAction;if(action==='reject'&&!confirm('Reject this phone booking?'))return;try{const {data,error}=await db().rpc('fr_partner_respond_universal_request',{p_request_id:btn.dataset.id,p_action:action});if(error)throw error;alert('Phone booking: '+data);await partnerPhoneLoad();await partnerLoad();}catch(e){alert('Could not update phone booking: '+(e.message||e));}});
 }catch(e){el.textContent='Phone booking load failed: '+(e.message||e);}
}
async function agentPartners(){
 const sel=$('frAgentPartner');if(!sel)return;
 const {data,error}=await db().rpc('fr_agent_list_approved_partners');
 if(error){sel.innerHTML='<option value="">Could not load partners</option>';return;}
 sel.innerHTML='<option value="">Select approved partner</option>'+(data||[]).map(p=>'<option value="'+esc(p.partner_id)+'">'+esc(p.partner_name||'Partner')+' · '+esc(p.partner_category||'')+'</option>').join('');
}
async function agentCreate(){
 const status=$('frAgentCreateStatus'),btn=$('frAgentCreate');if(!status||!btn)return;
 try{
  btn.disabled=true;status.textContent='Checking customer and creating booking…';
  let customerId=$('frAgentCustomerId').value.trim(),phone=$('frAgentCustomerPhone').value.trim();
  if(!customerId&&phone){const {data,error}=await db().rpc('fr_agent_find_customer',{p_phone:phone});if(error)throw error;if(data?.length===1)customerId=data[0].customer_id;else if(data?.length>1)throw Error('Multiple customer matches. Enter the exact Customer Profile ID.');}
  if(!customerId)throw Error('Enter a registered customer phone or Profile ID.');
  const partnerId=$('frAgentPartner').value;if(!partnerId)throw Error('Select an approved partner.');
  const lines=String($('frAgentLines').value||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length||lines.length>100||lines.some(x=>x.length>200))throw Error('Enter 1–100 item lines, each up to 200 characters.');
  const args={p_customer_id:customerId,p_category_id:$('frAgentCategoryId').value.trim(),p_category_name:$('frAgentCategory').value.trim(),p_partner_id:partnerId,p_delivery_address:$('frAgentAddress').value.trim(),p_lines:lines.map(raw_text=>({raw_text})),p_call_notes:$('frAgentNotes').value.trim()};
  const {data,error}=await db().rpc('fr_agent_create_phone_booking',args);if(error)throw error;
  status.textContent='Phone booking created: '+data+'. Partner response window: 10 minutes.';
  $('frAgentLines').value='';$('frAgentNotes').value='';await agentLoad();
 }catch(e){status.textContent='Could not create booking: '+(e.message||e);}finally{btn.disabled=false;}
}
async function agentLoad(){
 const el=$('frAgentQueue');if(!el)return;el.textContent='Loading phone bookings…';
 try{
  const {data,error}=await db().rpc('fr_agent_list_universal_bookings');if(error)throw error;
  if(!data?.length){el.innerHTML='<div class="empty-state">No phone bookings yet.</div>';return;}
  const {data:partners,error:partnerError}=await db().rpc('fr_agent_list_approved_partners');if(partnerError)throw partnerError;
  const cards=await Promise.all(data.map(async q=>{
   const b=await db().from('fr_phone_bookings').select('id,assignment_status,payment_amount_paise,payment_reference').eq('quotation_id',q.quotation_id).maybeSingle();
   if(b.error)throw b.error;
   const booking=b.data;
   const opts='<option value="">Choose partner to reassign</option>'+(partners||[]).map(x=>'<option value="'+esc(x.partner_id)+'" '+(x.partner_id===q.partner_id?'selected':'')+'>'+esc(x.partner_name||'Partner')+' · '+esc(x.partner_category||'')+'</option>').join('');
   return '<article class="card" style="margin:8px 0"><div class="row" style="justify-content:space-between"><b>'+esc(q.category_name)+' · '+esc(q.status)+'</b><small>'+esc(booking?.assignment_status||'')+'</small></div><p>Customer: '+esc(q.customer_name)+' · '+esc(q.customer_phone)+'</p><p>'+esc(q.delivery_address||'')+'</p><small>Request '+esc(q.quotation_id)+'</small><div class="field"><label>Reassign partner</label><select data-agent-partner="'+esc(q.quotation_id)+'">'+opts+'</select></div><button class="btn light" data-agent-reassign="'+esc(q.quotation_id)+'">Reassign (10-minute response window)</button><div class="field"><label>UPI amount ₹</label><input data-agent-amount="'+esc(booking?.id||'')+'" type="number" min="0.01" step="0.01" placeholder="Amount"></div><div class="field"><label>UPI Transaction / UTR reference</label><input data-agent-ref="'+esc(booking?.id||'')+'" maxlength="120" placeholder="Transaction reference"></div><button class="btn purple" data-agent-payment="'+esc(booking?.id||'')+'" '+(!booking?'disabled':'')+'>Mark payment received</button></article>';
  }));
  el.innerHTML=cards.join('');
  el.querySelectorAll('[data-agent-reassign]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.agentReassign,partner=el.querySelector('[data-agent-partner="'+id+'"]').value;if(!partner){alert('Select an approved partner.');return;}try{const {error}=await db().rpc('fr_agent_reassign_universal_booking',{p_request_id:id,p_partner_id:partner});if(error)throw error;alert('Partner reassigned.');await agentLoad();}catch(e){alert('Reassignment failed: '+(e.message||e));}});
  el.querySelectorAll('[data-agent-payment]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.agentPayment;if(!id)return;const amount=Number(el.querySelector('[data-agent-amount="'+id+'"]').value),reference=el.querySelector('[data-agent-ref="'+id+'"]').value.trim();if(!(amount>0)||!reference){alert('Enter amount and UPI transaction reference.');return;}try{const {error}=await db().rpc('fr_phone_booking_mark_payment',{p_booking_id:id,p_amount_paise:Math.round(amount*100),p_reference:reference,p_receiver:'partner'});if(error)throw error;alert('Payment marked received with transaction reference.');await agentLoad();}catch(e){alert('Payment not recorded: '+(e.message||e));}});
 }catch(e){el.textContent='Support booking queue failed: '+(e.message||e);}
}

function refresh(){ensure();if($('frUniversalCustomerQuotes'))customerLoad();if($('frUniversalPartnerQuotes')){partnerLoad();partnerPhoneLoad();}ensureAgentPanel();}
window.frUniversalQuotationPortal={refresh,customerLoad,partnerLoad,partnerPhoneLoad,agentLoad};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(refresh,700));else setTimeout(refresh,700);
window.addEventListener('focus',()=>setTimeout(refresh,300));
window.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(refresh,300);});
try{const client=db();if(client?.auth?.onAuthStateChange)client.auth.onAuthStateChange((event)=>{if(['SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED','INITIAL_SESSION'].includes(event))setTimeout(refresh,1200);});}catch(_){}
const mo=new MutationObserver(()=>{if($('orders')||$('partnerOrders')){ensure();}});if(document.body)mo.observe(document.body,{childList:true,subtree:true});
})();
