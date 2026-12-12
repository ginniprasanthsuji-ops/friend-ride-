(function(){
'use strict';
const COMMISSION_PANEL_VERSION='single-active-statement-v2';
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function panel(id,title,body){let el=document.getElementById(id);if(!el){el=document.createElement('section');el.id=id;el.className='card';el.style.cssText='margin:14px 0;border:1px solid #dbe7f1;border-radius:18px;background:#fff;padding:16px;';const host=document.getElementById(id==='frPartnerCommissionPanel'?'partnerDashboard':'adminDashboard');if(!host)return null;const hero=host.querySelector('.hero');if(hero)hero.insertAdjacentElement('afterend',el);else host.prepend(el);}el.innerHTML='<h3 style="margin:0 0 12px;color:#173b5b">'+title+'</h3>'+body;return el;}
async function loadPartner(){
 const el=panel('frPartnerCommissionPanel','🤝 MY PARTNER SALES','<p>Loading your sales and commission…</p>');if(!el)return;
 const sb=window.supabaseClientForFood;if(!sb||!window.currentUser?.id){el.innerHTML='<h3>🤝 MY PARTNER SALES</h3><p>Please log in with your approved Partner account.</p>';return;}
 const [sum,statementResult]=await Promise.all([sb.rpc('fr_partner_commission_my_summary'),sb.rpc('fr_partner_commission_my_statements')]);
 if(sum.error){el.innerHTML='<h3>🤝 MY PARTNER SALES</h3><p style="color:#b42318">Unable to load commission data: '+esc(sum.error.message)+'</p>';return;}
 const x=sum.data||{};
 const sales=Number(x.lifetime_sales||0),commission=Number(x.lifetime_commission||0),due=Number(x.commission_due||0),paid=Number(x.commission_paid||0);
 const statementRows=statementResult.error?[]:(statementResult.data||[]).slice().sort((a,b)=>String(b.generated_at||'').localeCompare(String(a.generated_at||'')));
 const latest=statementRows[0]||null;
 const latestMarkup=latest
  ?'<div style="margin-top:14px;padding:13px;border:1px solid #dbe7f1;border-radius:13px;background:#f8fbff"><h4 style="margin:0 0 8px;color:#173b5b">Latest Period Statement</h4><b>'+esc(latest.period_start)+' – '+esc(latest.period_end)+'</b><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px"><div><small style="color:#64748b">Period Sales</small><strong style="display:block;color:#173b5b">'+money(latest.sales_total)+'</strong></div><div><small style="color:#64748b">Commission (2.5%)</small><strong style="display:block;color:#173b5b">'+money(latest.commission_total)+'</strong></div><div><small style="color:#64748b">Paid</small><strong style="display:block;color:#173b5b">'+money(latest.amount_paid)+'</strong></div><div><small style="color:#64748b">Outstanding</small><strong style="display:block;color:#173b5b">'+money(latest.outstanding)+'</strong></div></div><small style="display:block;margin-top:8px;color:#64748b">Status: '+esc(latest.status||'—')+' · Latest generated period only</small></div>'
  :'<div style="margin-top:14px;padding:12px;border:1px solid #e2ebf3;border-radius:13px;color:#64748b;font-size:13px">No period statement generated yet. Your statement dates and totals will appear here after Admin generates the period statement.</div>';
 el.innerHTML='<h3 style="margin:0 0 14px;color:#173b5b">🤝 MY PARTNER SALES</h3><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">'+[
 ['Total Sales',money(sales)],['Commission Payable (2.5%)',money(commission)],['Previous Commission Due',money(due)],['Commission Paid',money(paid)]
 ].map(a=>'<div style="background:#f5f9fc;border:1px solid #e2ebf3;border-radius:13px;padding:13px"><small style="color:#64748b">'+a[0]+'</small><strong style="display:block;font-size:20px;color:#173b5b;margin-top:5px">'+a[1]+'</strong></div>').join('')+'</div>'+latestMarkup+'<div style="margin-top:14px;padding:13px;border:1px solid #e2ebf3;border-radius:13px;background:#fff"><h4 style="margin:0 0 9px;color:#173b5b">Commission Calculator</h4><label style="display:block;font-size:13px;color:#64748b">Enter sales amount (₹)<input id="frPartnerCalcSales" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Enter sales amount" style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:12px;border:1px solid #d5e0ea;border-radius:10px;font-size:16px"></label><div style="display:flex;justify-content:space-between;gap:10px;margin-top:12px"><span style="color:#64748b">Estimated commission (2.5%)</span><strong id="frPartnerCalcResult" style="color:#173b5b">'+money(0)+'</strong></div></div><p style="font-size:12px;color:#64748b;margin:11px 0 0">Commission is 2.5% of eligible paid sales. Customers pay directly to your registered QR/UPI. No extra 2.5% customer fee. Total amount to pay: '+money(due)+'. Commission paid: '+money(paid)+'.</p>';
 const input=el.querySelector('#frPartnerCalcSales'),output=el.querySelector('#frPartnerCalcResult');
 input.addEventListener('input',()=>{const amount=Math.max(0,Number(input.value)||0);output.textContent=money(amount*0.025);});
}
async function loadAdmin(){
 const el=panel('frAdminPartnerCommissionPanel','📊 Partner Commission Collection Overview','<p>Loading partner balances…</p>');if(!el)return;
 const sb=window.supabaseClientForFood;if(!sb||window.selectedRole!=='admin'){el.innerHTML='<h3>📊 Partner Commission</h3><p>Admin login required.</p>';return;}
 const [q,cq]=await Promise.all([
  sb.rpc('fr_admin_partner_commission_overview'),
  sb.from('fr_partner_commission_collections').select('id,statement_id,partner_id,amount_received,payment_method,utr_reference,verification_status,created_at').order('created_at',{ascending:false}).limit(100)
 ]);
 if(q.error||cq.error){el.innerHTML='<h3>📊 Partner Commission</h3><p style="color:#b42318">'+esc((q.error||cq.error).message)+'</p>';return;}
 const rows=q.data||[],collections=cq.data||[];
 let activeStatement=null;
 if(el.dataset.activeStatementId){
  const active=await sb.from('fr_partner_commission_statements').select('id,partner_id,period_start,period_end,sales_total,commission_total,amount_due,amount_paid,status').eq('id',el.dataset.activeStatementId).maybeSingle();
  if(!active.error&&active.data)activeStatement=active.data;
  else delete el.dataset.activeStatementId;
 }
 const statementMarkup=activeStatement
  ?'<div style="border:1px solid #dbe7f1;border-radius:13px;padding:12px;margin-top:10px;background:#f8fbff"><b>'+esc(activeStatement.period_start)+' – '+esc(activeStatement.period_end)+'</b><div style="font-size:12px;color:#64748b;margin-top:5px">Sales '+money(activeStatement.sales_total)+' · Commission '+money(activeStatement.commission_total)+'</div><div style="font-size:13px;margin-top:6px">Due <b>'+money(activeStatement.amount_due)+'</b> · Paid <b>'+money(activeStatement.amount_paid)+'</b> · Balance <b>'+money(Math.max(0,Number(activeStatement.amount_due)-Number(activeStatement.amount_paid)))+'</b> · '+esc(activeStatement.status)+'</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:9px"><input aria-label="Collection amount" type="number" min="0.01" step="0.01" placeholder="Amount ₹" data-active-amount style="padding:9px;border:1px solid #d5e0ea;border-radius:9px"><input aria-label="UTR reference" type="text" placeholder="PhonePe UTR" data-active-utr style="padding:9px;border:1px solid #d5e0ea;border-radius:9px"></div><button type="button" data-active-collect style="margin-top:8px;padding:9px 12px;border:0;border-radius:9px;background:#e8f1fa;color:#17466a;font-weight:800">Record pending collection</button><button type="button" data-clear-active style="margin:8px 0 0 7px;padding:9px 12px;border:0;border-radius:9px;background:#eef2f6;color:#40566b;font-weight:700">Close statement</button></div>'
  :'<p style="font-size:12px;color:#64748b;margin:8px 0">No statement selected. Choose a partner and date range, then generate. Only one selected period is shown here. Generating another period replaces this statement on screen; previously saved financial records remain safely stored.</p>';
 el.innerHTML='<h3>📊 Partner Commission Collection Overview</h3><p style="font-size:12px;color:#64748b">Generate a statement for one exact period. A new statement replaces the previous on-screen result; saved financial records remain in the database.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0"><label style="font-size:12px">Period start<input id="frCommissionStart" type="date" style="display:block;width:100%;padding:9px;border:1px solid #d5e0ea;border-radius:9px"></label><label style="font-size:12px">Period end<input id="frCommissionEnd" type="date" style="display:block;width:100%;padding:9px;border:1px solid #d5e0ea;border-radius:9px"></label></div><div id="frCommissionPartnerRows">'+(rows.length?rows.map(r=>'<div style="border-top:1px solid #e5edf4;padding:11px 0"><b>'+esc(r.business_name||r.partner_name||'Partner')+'</b><div style="font-size:12px;color:#64748b">'+esc(r.partner_category||'Partner')+' · Sales '+money(r.lifetime_sales)+' · Commission '+money(r.commission_total)+'</div><div style="font-weight:850;color:#a15a08">Outstanding: '+money(r.outstanding)+'</div><button type="button" data-partner="'+esc(r.partner_id)+'" style="margin-top:7px;padding:8px 12px;border:0;border-radius:9px;background:#e8f1fa;color:#17466a;font-weight:800">Generate period statement</button></div>').join(''):'<p>No partner accounts found.</p>')+'</div><h4>Selected Statement (one period only) & PhonePe Collection</h4><div id="frCommissionStatements">'+statementMarkup+'</div><h4>Pending / Recent Collections</h4><div id="frCommissionCollections">'+(collections.length?collections.map(c=>'<div style="border-top:1px solid #e5edf4;padding:9px 0"><b>'+money(c.amount_received)+' · '+esc(c.payment_method)+'</b><div style="font-size:12px;color:#64748b">UTR: '+esc(c.utr_reference||'Not entered')+' · '+esc(c.verification_status)+'</div>'+(c.verification_status==='pending'?'<button type="button" data-verify="'+c.id+'" style="margin-top:6px;padding:7px 11px;border:0;border-radius:9px;background:#e7f6ed;color:#17623a;font-weight:800">Verify receipt & mark paid</button>':'')+'</div>').join(''):'<p>No collection records.</p>')+'</div><p id="frCommissionAdminMessage" style="font-size:12px;color:#64748b"></p>';
 const msg=el.querySelector('#frCommissionAdminMessage');
 el.querySelectorAll('button[data-partner]').forEach(btn=>btn.addEventListener('click',async()=>{
  const start=el.querySelector('#frCommissionStart').value,end=el.querySelector('#frCommissionEnd').value;
  if(!start||!end||end<start){msg.textContent='Select a valid start and end date.';return;}
  btn.disabled=true;msg.textContent='Generating selected period statement…';
  const out=await sb.rpc('fr_partner_commission_generate_statement',{p_partner_id:btn.dataset.partner,p_period_start:start,p_period_end:end});
  if(out.error){msg.textContent='Error: '+out.error.message;btn.disabled=false;return;}
  const found=await sb.from('fr_partner_commission_statements').select('id,partner_id,period_start,period_end,sales_total,commission_total,amount_due,amount_paid,status').eq('partner_id',btn.dataset.partner).eq('period_start',start).eq('period_end',end).order('generated_at',{ascending:false}).limit(1).maybeSingle();
  if(found.error||!found.data){msg.textContent='Statement generated, but could not load the selected result: '+(found.error?.message||'No matching statement found');btn.disabled=false;return;}
  el.dataset.activeStatementId=found.data.id;
  msg.textContent='Selected statement loaded. Previous on-screen statement replaced.';
  await loadAdmin();
 }));
 const collect=el.querySelector('[data-active-collect]');
 if(collect)collect.addEventListener('click',async()=>{
  const amount=Number(el.querySelector('[data-active-amount]').value),utr=el.querySelector('[data-active-utr]').value.trim();
  if(!(amount>0)){msg.textContent='Enter a valid collection amount.';return;}
  collect.disabled=true;msg.textContent='Saving collection as pending verification…';
  const out=await sb.from('fr_partner_commission_collections').insert({statement_id:activeStatement.id,partner_id:activeStatement.partner_id,amount_received:amount,payment_method:'phonepe',utr_reference:utr||null,verification_status:'pending',created_by:window.currentUser?.id||null}).select('id').single();
  if(out.error){msg.textContent='Error: '+out.error.message;collect.disabled=false;return;}
  msg.textContent='Collection saved as pending. Verify after checking the actual PhonePe receipt.';
  await loadAdmin();
 });
 const clear=el.querySelector('[data-clear-active]');
 if(clear)clear.addEventListener('click',()=>{delete el.dataset.activeStatementId;loadAdmin();});
 el.querySelectorAll('button[data-verify]').forEach(btn=>btn.addEventListener('click',async()=>{
  if(!confirm('Have you checked the PhonePe receipt and UTR against your account? Only confirm if the money is actually received.'))return;
  btn.disabled=true;msg.textContent='Verifying collection…';
  const out=await sb.rpc('fr_partner_commission_verify_collection',{p_collection_id:btn.dataset.verify,p_admin_notes:'PhonePe receipt manually checked by admin'});
  msg.textContent=out.error?'Verification failed: '+out.error.message:'Collection verified and statement balance updated.';
  await loadAdmin();
 }));
}
window.frLoadPartnerCommissionPanel=loadPartner;window.frLoadAdminPartnerCommissionPanel=loadAdmin;
const oldShow=window.showPage;
if(typeof oldShow==='function')window.showPage=function(id){const result=oldShow.apply(this,arguments);if(id==='partnerDashboard')loadPartner();if(id==='adminDashboard')loadAdmin();return result;};
document.addEventListener('DOMContentLoaded',()=>{if(document.getElementById('partnerDashboard')?.classList.contains('active'))loadPartner();if(document.getElementById('adminDashboard')?.classList.contains('active'))loadAdmin();});
})();