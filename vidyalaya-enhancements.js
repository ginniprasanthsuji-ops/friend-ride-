/* FRIEND RIDE Vidyalaya UX + lead intake enhancement. Additive; preserves OTP, push, rides, ERS/RRS. */
(function(){
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function ensureModal(){
  let m=document.getElementById('frVidyalayaLeadModal');
  if(m)return m;
  m=document.createElement('div');m.id='frVidyalayaLeadModal';
  m.style.cssText='position:fixed;inset:0;z-index:100100;background:#10182dcc;display:none;overflow:auto;padding:12px;align-items:flex-start;justify-content:center';
  m.innerHTML='<section style="width:min(100%,680px);margin:12px auto;background:#fff;border-radius:22px;padding:18px;color:#1c2940;box-shadow:0 20px 60px #0004"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><h2 style="margin:0;color:#19365b">🎓 Vidyalaya — Enquiry & Partner Registration</h2><p style="margin:4px 0;color:#66758a;font-size:13px">A reachable mobile number is required so the school team can contact you.</p></div><button type="button" id="frVLeadClose" style="border:0;border-radius:10px;padding:10px;background:#edf2f8">✕</button></div><form id="frVLeadForm" style="display:grid;gap:10px;margin-top:12px"><label>Request type *<select name="requestCategory" required><option value="">Choose</option><option>School Partner Registration</option><option>Admission Enquiry</option><option>Student Registration</option><option>Homework Support</option><option>Tuition / Learning Classes</option><option>Teacher / Tutor Registration</option><option>Parent Request</option><option>Attendance / Marks / Progress</option><option>Other</option></select></label><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><label>Contact person / Parent / Partner name *<input name="contactName" required minlength="2" maxlength="120" placeholder="Full name"></label><label>Mobile number *<input name="contactPhone" type="tel" inputmode="tel" autocomplete="tel" required pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit mobile number"></label><label>School / Institute name<input name="schoolName" maxlength="180" placeholder="School name"></label><label>Student name<input name="studentName" maxlength="180" placeholder="Student full name"></label><label>Class / Section<input name="classSection" maxlength="60" placeholder="e.g. Class 8 - A"></label><label>Subject / Course<input name="subjectCourse" maxlength="120" placeholder="Maths, Science, English..."></label><label>Learning mode<select name="learningMode"><option value="">Choose</option><option>School / In-person</option><option>Online</option><option>Hybrid</option><option>Home Tuition</option></select></label><label>Preferred time<input name="preferredTime" maxlength="100" placeholder="e.g. Weekdays 5–7 PM"></label><label>How did you hear about Vidyalaya?<select name="leadSource"><option value="">Choose</option><option>FRIEND RIDE App</option><option>School Referral</option><option>Teacher Referral</option><option>Social Media</option><option>Local Promotion</option><option>Other</option></select></label><label style="grid-column:1/-1">Address / Area<input name="contactAddress" maxlength="500" placeholder="Village / Town, Mandal, District"></label></div><label>Request details / Requirements<textarea name="requestDetails" rows="4" maxlength="4000" placeholder="Tell us about admission, classes, teaching services, homework, or school partnership needs"></textarea></label><p style="margin:0;color:#6a7586;font-size:11px">Email is not required. A valid Indian mobile number is required for follow-up.</p><button type="submit" style="border:0;border-radius:13px;padding:14px;background:#183c68;color:#fff;font-weight:800">Submit Enquiry</button><div id="frVLeadStatus" role="status" style="font-size:13px;color:#37506c"></div></form></section>';
  document.body.appendChild(m);
  m.querySelector('#frVLeadClose').onclick=()=>m.style.display='none';
  m.addEventListener('click',e=>{if(e.target===m)m.style.display='none'});
  const leadForm=m.querySelector('#frVLeadForm');
  const category=leadForm.querySelector('[name="requestCategory"]'),schoolName=leadForm.querySelector('[name="schoolName"]');
  const syncSchoolRequired=()=>{schoolName.required=category.value==='School Partner Registration';};
  category.addEventListener('change',syncSchoolRequired);syncSchoolRequired();
  leadForm.addEventListener('submit',submitLead);
  return m;
 }
 function openLeadForm(){const m=ensureModal();const form=m.querySelector('#frVLeadForm');form.style.display='grid';m.querySelector('#frVAdminLeadList')?.remove();m.querySelector('h2').textContent='🎓 Vidyalaya — Enquiry & Partner Registration';m.querySelector('p').textContent='A reachable mobile number is required so the school team can contact you.';m.style.display='flex';}
 async function submitLead(e){
  e.preventDefault();
  const form=e.currentTarget,status=form.querySelector('#frVLeadStatus'),v=Object.fromEntries(new FormData(form).entries());
  const phone=String(v.contactPhone||'').replace(/\D/g,'');
  if(!/^[6-9][0-9]{9}$/.test(phone)){status.textContent='Enter a valid Indian 10-digit mobile number.';return;}
  if(!window.sb){status.textContent='Connection unavailable. Please retry when the app is online.';return;}
  status.textContent='Submitting your enquiry…';
  const payload={
   p_lead_type:String(v.requestCategory).includes('Partner')?'school_partner':String(v.requestCategory).includes('Teacher')?'teacher_tutor':'parent_student',
   p_contact_name:String(v.contactName).trim(),p_contact_phone:phone,
   p_school_name:String(v.schoolName||'').trim()||null,p_student_name:String(v.studentName||'').trim()||null,
   p_class_section:String(v.classSection||'').trim()||null,p_request_category:String(v.requestCategory).trim(),
   p_subject_course:String(v.subjectCourse||'').trim()||null,p_learning_mode:String(v.learningMode||'').trim()||null,
   p_preferred_time:String(v.preferredTime||'').trim()||null,p_request_details:String(v.requestDetails||'').trim()||null,
   p_contact_address:String(v.contactAddress||'').trim()||null,p_lead_source:String(v.leadSource||'').trim()||'FRIEND RIDE App'
  };
  const {data,error}=await sb.rpc('fr_vschool_submit_lead',payload);
  if(error){status.textContent='Could not submit: '+error.message;return;}
  status.textContent='Enquiry submitted successfully. Reference: '+data+'. The Vidyalaya team can contact you on the mobile number provided.';
  form.reset();
 }
 async function openAdminLeads(){
  const m=ensureModal();m.style.display='flex';
  const form=m.querySelector('#frVLeadForm'),title=m.querySelector('h2'),desc=m.querySelector('p'),close=m.querySelector('#frVLeadClose');
  form.style.display='none';title.textContent='🎓 Vidyalaya — Admin Lead Inbox';desc.textContent='Review school, parent, student and teacher enquiries.';close.onclick=()=>{m.style.display='none';form.style.display='grid';title.textContent='🎓 Vidyalaya — Enquiry & Partner Registration';desc.textContent='A reachable mobile number is required so the school team can contact you.'};
  let status=m.querySelector('#frVAdminLeadList');if(!status){status=document.createElement('div');status.id='frVAdminLeadList';status.style.cssText='margin-top:14px;font-size:13px';form.parentElement.appendChild(status);}
  if(!window.sb){status.textContent='Supabase connection unavailable.';return;}
  const {data,error}=await sb.from('fr_vschool_leads').select('*').order('created_at',{ascending:false}).limit(100);
  if(error){status.textContent='Admin access required or leads could not load: '+error.message;return;}
  status.innerHTML=(data||[]).map(x=>'<article style="border:1px solid #e2e9f1;border-radius:13px;padding:12px;margin:9px 0"><b>'+esc(x.request_category)+'</b> · '+esc(x.contact_name)+'<p style="margin:5px 0">📞 <a href="tel:'+esc(x.contact_phone)+'">'+esc(x.contact_phone)+'</a> · '+esc(x.school_name||'')+'</p><small>'+esc(x.student_name||'')+' · '+esc(x.class_section||'')+' · '+esc(x.lead_source||'')+'</small><p>'+esc(x.request_details||'')+'</p><label>Status <select data-lead-id="'+esc(x.id)+'"><option '+(x.status==='new'?'selected':'')+'>new</option><option '+(x.status==='contacted'?'selected':'')+'>contacted</option><option '+(x.status==='qualified'?'selected':'')+'>qualified</option><option '+(x.status==='closed'?'selected':'')+'>closed</option></select></label></article>').join('')||'No Vidyalaya enquiries yet.';
  status.querySelectorAll('select[data-lead-id]').forEach(sel=>sel.addEventListener('change',async()=>{const {error}=await sb.from('fr_vschool_leads').update({status:sel.value}).eq('id',sel.dataset.leadId);if(error)alert('Status update failed: '+error.message);}));
 }
 function addMenu(){
  const drawer=document.querySelector('.drawer');
  if(drawer&&!drawer.querySelector('[data-fr-vidyalaya-dashboard]')){
   const head=drawer.querySelector('.drawer-head');
   const group=document.createElement('div');group.innerHTML='<div class="menu-label">LEARNING</div><button class="menu-item" data-fr-vidyalaya-dashboard><span class="mi">🎓</span>Vidyalaya Dashboard</button><button class="menu-item" data-fr-vidyalaya-leads><span class="mi">📝</span>Vidyalaya Enquiry / Partner</button><button class="menu-item" data-fr-vidyalaya-admin><span class="mi">📋</span>Vidyalaya Lead Inbox (Admin)</button>';
   (head?.nextSibling?drawer.insertBefore(group,head.nextSibling):drawer.appendChild(group));
   group.querySelector('[data-fr-vidyalaya-dashboard]').onclick=()=>{if(window.frOpenVidyalaya)window.frOpenVidyalaya();else if(window.frVSchoolStart)window.frVSchoolStart();};
   group.querySelector('[data-fr-vidyalaya-leads]').onclick=openLeadForm;
   group.querySelector('[data-fr-vidyalaya-admin]').onclick=openAdminLeads;
  }
  const launch=document.querySelector('#frFeatureLaunchCards .fr-feature-launch-grid');
  if(launch&&!launch.querySelector('[data-fr-vidyalaya-enquiry]')){
   const b=document.createElement('button');b.type='button';b.className='fr-feature-launch-card';b.dataset.frVidyalayaEnquiry='1';b.innerHTML='<span class="fr-feature-launch-art fr-art-vidyalaya">📝</span><b>Vidyalaya Enquiry</b><small>School partner • Parent • Student</small>';b.onclick=openLeadForm;launch.appendChild(b);
  }
 }
 window.frOpenVidyalayaEnquiry=openLeadForm;
 window.frOpenVidyalayaAdminLeads=openAdminLeads;
 window.ufr21OpenSchool=openLeadForm;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addMenu);else addMenu();
})();
