(function(){
'use strict';
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function panel(id,title,body){let el=document.getElementById(id);if(!el){el=document.createElement('section');el.id=id;el.className='card';el.style.cssText='margin:14px 0;border:1px solid #dbe7f1;border-radius:18px;background:#fff;padding:16px;';const host=document.getElementById(id==='frPartnerCommissionPanel'?'partnerDashboard':'adminDashboard');if(!host)return null;const hero=host.querySelector('.hero');if(hero)hero.insertAdjacentElement('afterend',el);else host.prepend(el);}el.innerHTML='<h3 style="margin:0 0 12px;color:#173b5b">'+title+'</h3>'+body;return el;}
async function loadPartner(){
 const el=panel('frPartnerCommissionPanel','💼 Partner Commission & Weekly Statement','<p>Loading your commission details…</p>');if(!el)return;
 const sb=window.supabaseClientForFood;if(!sb||!window.currentUser?.id){el.innerHTML='<h3>💼 Partner Commission</h3><p>Please log in with your approved Partner account.</p>';return;}
 const [sum,stm]=await Promise.all([sb.rpc('fr_partner_commission_my_summary'),sb.rpc('fr_partner_commission_my_statements')]);
 if(sum.error||stm.error){el.innerHTML='<h3>💼 Partner Commission</h3><p style="color:#b42318">Unable to load commission data: '+esc((sum.error||stm.error).message)+'</p>';return;}
 const x=sum.data||{},rows=stm.data||[];
 el.innerHTML='<h3>💼 Partner Commission & Weekly Statements</h3><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px">'+[['Lifetime Sales',money(x.lifetime_sales)],['Commission @ 2.5%',money(x.lifetime_commission)],['Outstanding Due',money(x.commission_due)],['Commission Paid',money(x.commission_paid)]].map(a=>'<div style="background:#f5f9fc;border:1px solid #e2ebf3;border-radius:13px;padding:11px"><small style="color:#64748b">'+a[0]+'</small><strong style="display:block;font-size:19px;color:#173b5b">'+a[1]+'</strong></div>').join('')+'</div><p style="font-size:12px;color:#64748b;margin:10px 0">Customers pay directly to your registered QR/UPI. FRIEND RIDE commission is 2.5% of eligible paid sales; no extra 2.5% customer fee.</p><h4>Statements</h4>'+(rows.length?rows.map(r=>'<div style="border-top:1px solid #e5edf4;padding:10px 0"><b>'+esc(r.period_start)+' – '+esc(r.period_end)+'</b><span style="float:right;font-weight:800">'+money(r.amount_due)+'</span><div style="font-size:12px;color:#64748b">Sales '+money(r.sales_total)+' · Commission '+money(r.commission_total)+' · Paid '+money(r.amount_paid)+' · Balance '+money(r.outstanding)+' · '+esc(r.status)+'</div></div>').join(''):'<p style="color:#64748b">No statements generated yet.</p>');
}
async function loadAdmin(){
 const el=panel('frAdminPartnerCommissionPanel','📊 Partner Commission Collection Overview','<p>Loading partner balances…</p>');if(!el)return;
 const sb=window.supabaseClientForFood;if(!sb||window.selectedRole!=='admin'){el.innerHTML='<h3>📊 Partner Commission</h3><p>Admin login required.</p>';return;}
 const q=await sb.rpc('fr_admin_partner_commission_overview');
 if(q.error){el.innerHTML='<h3>📊 Partner Commission</h3><p style="color:#b42318">'+esc(q.error.message)+'</p>';return;}
 const rows=q.data||[];
 el.innerHTML='<h3>📊 Partner Commission Collection Overview</h3><p style="font-size:12px;color:#64748b">Generate a statement only after the selected period has ended. Verify PhonePe/UPI receipts before marking collections paid.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0"><label style="font-size:12px">Period start<input id="frCommissionStart" type="date" style="display:block;width:100%;padding:9px;border:1px solid #d5e0ea;border-radius:9px"></label><label style="font-size:12px">Period end<input id="frCommissionEnd" type="date" style="display:block;width:100%;padding:9px;border:1px solid #d5e0ea;border-radius:9px"></label></div><div id="frCommissionPartnerRows">'+(rows.length?rows.map(r=>'<div style="border-top:1px solid #e5edf4;padding:11px 0"><b>'+esc(r.business_name||r.partner_name||'Partner')+'</b><div style="font-size:12px;color:#64748b">'+esc(r.partner_category||'Partner')+' · Sales '+money(r.lifetime_sales)+' · Commission '+money(r.commission_total)+'</div><div style="font-weight:850;color:#a15a08">Outstanding: '+money(r.outstanding)+'</div><button type="button" data-partner="'+esc(r.partner_id)+'" style="margin-top:7px;padding:8px 12px;border:0;border-radius:9px;background:#e8f1fa;color:#17466a;font-weight:800">Generate period statement</button></div>').join(''):'<p>No partner accounts found.</p>')+'</div><p id="frCommissionAdminMessage" style="font-size:12px;color:#64748b"></p>';
 el.querySelectorAll('button[data-partner]').forEach(btn=>btn.addEventListener('click',async()=>{
  const start=el.querySelector('#frCommissionStart').value,end=el.querySelector('#frCommissionEnd').value,msg=el.querySelector('#frCommissionAdminMessage');
  if(!start||!end||end<start){msg.textContent='Select a valid start and end date.';return;}
  btn.disabled=true;msg.textContent='Generating statement…';
  const out=await sb.rpc('fr_partner_commission_generate_statement',{p_partner_id:btn.dataset.partner,p_period_start:start,p_period_end:end});
  msg.textContent=out.error?'Error: '+out.error.message:'Statement generated / already exists. Refreshing balances…';
  if(!out.error)await loadAdmin();else btn.disabled=false;
 }));
}
window.frLoadPartnerCommissionPanel=loadPartner;window.frLoadAdminPartnerCommissionPanel=loadAdmin;
const oldShow=window.showPage;
if(typeof oldShow==='function')window.showPage=function(id){const result=oldShow.apply(this,arguments);if(id==='partnerDashboard')loadPartner();if(id==='adminDashboard')loadAdmin();return result;};
document.addEventListener('DOMContentLoaded',()=>{if(document.getElementById('partnerDashboard')?.classList.contains('active'))loadPartner();if(document.getElementById('adminDashboard')?.classList.contains('active'))loadAdmin();});
})();