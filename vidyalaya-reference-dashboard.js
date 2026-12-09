/* Vidyalaya reference dashboard refresh. Additive presentation layer; keeps existing data/RPC handlers intact. */
(function(){
 'use strict';
 const css = `
 #frVSchoolContent .fr-vschool-ref-hero{display:flex;align-items:center;gap:13px;padding:16px 18px;border:1px solid #e1e9f5;border-radius:18px;background:linear-gradient(110deg,#edf5ff,#f4f0ff);margin:12px 0}
 #frVSchoolContent .fr-vschool-ref-avatar{width:54px;height:54px;display:grid;place-items:center;border-radius:17px;background:#fff;font-size:29px;box-shadow:0 3px 12px #244a8018}
 #frVSchoolContent .fr-vschool-ref-hero h3{margin:0 0 4px;color:#173d73;font-size:19px}
 #frVSchoolContent .fr-vschool-ref-hero p{margin:0;color:#61718a;font-size:12px}
 #frVSchoolContent .fr-vschool-ref-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
 #frVSchoolContent .fr-vschool-ref-tile{min-height:104px;border:1px solid #dfe7f2;border-radius:17px;background:#fff;color:#1e3557;padding:13px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;font-weight:800;box-shadow:0 4px 13px #16345c0b;cursor:pointer}
 #frVSchoolContent .fr-vschool-ref-tile:active{transform:scale(.98)}
 #frVSchoolContent .fr-vschool-ref-tile .ico{font-size:27px;line-height:1}
 #frVSchoolContent .fr-vschool-ref-tile small{font-size:11px;font-weight:500;color:#718096;line-height:1.35}
 #frVSchoolContent .fr-vschool-ref-section{margin:14px 0;padding:15px;border:1px solid #e1e9f4;border-radius:17px;background:#fff}
 #frVSchoolContent .fr-vschool-ref-section h3{margin:0 0 10px;color:#183b70;font-size:16px}
 #frVSchoolContent .fr-vschool-ref-flow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #frVSchoolContent .fr-vschool-ref-flow>div{padding:11px;border-radius:12px;background:#f3f7ff;color:#294b7d;font-size:12px;font-weight:700}
 #frVSchoolContent .fr-vschool-ref-flow small{display:block;margin-top:4px;color:#718096;font-weight:500}
 @media(min-width:650px){#frVSchoolContent .fr-vschool-ref-grid{grid-template-columns:repeat(4,minmax(0,1fr))}#frVSchoolContent .fr-vschool-ref-flow{grid-template-columns:repeat(4,minmax(0,1fr))}}
 `;
 const style=document.createElement('style');style.id='fr-vschool-reference-dashboard-style';style.textContent=css;document.head.appendChild(style);
 const roleConfig={
  teacher:{icon:'👩‍🏫',title:'Teacher Dashboard',tiles:[['📅','Attendance','Record daily attendance','attendance'],['📖','Homework','Assign and review homework','homework'],['📝','Assignments','Review student submissions','homework'],['🔤','Marks / Results','Review academic results','marks'],['🗓️','Timetable','Manage class schedule','timetable'],['📈','Student Progress','Daily improvement records','dailyprogress'],['💬','Parent Communication','Messages with families','messages'],['🔔','Notices / Announcements','School notifications','notifications'],['💳','UPI & QR Payment','Teacher payment profile','payment']]},
  student:{icon:'🎒',title:'Student Dashboard',tiles:[['🗓️','My Attendance','View attendance record','myattendance'],['📖','Homework','Tasks from your teacher','homework'],['📋','Assignments','Complete and submit work','homework'],['🔤','Marks / Results','View marks and feedback','marks'],['🗓️','Timetable','Your class schedule','timetable'],['📈','My Progress','Track your learning','progress'],['📚','Study Updates','Daily learning notes','dailyprogress'],['🔔','Notices / Announcements','School notifications','notifications']]},
  parent:{icon:'👨‍👩‍👧',title:'Parent Dashboard',tiles:[['🗓️',"Child’s Attendance",'Track your child’s attendance','parent'],['📖','Homework','View assigned homework','homework'],['🔤','Marks / Results','Review academic performance','marks'],['📋','Assignments','Check submitted work','homework'],['📈','Progress Report','Learning progress updates','progress'],['💬','Teacher Communication','Contact the school team','messages'],['🔔','Notices / Circulars','School announcements','notifications'],['👧','Child Overview','Open linked child details','parent']]},
  admin:{icon:'🛡️',title:'Admin Dashboard',tiles:[['🏫','School Members','Students and teachers','members'],['🧾','Admissions','Enquiries and registrations','leads'],['👥','Students & Teachers','Manage school members','members'],['📅','Attendance','School attendance records','attendance'],['🔤','Marks / Results','Academic records','marks'],['📖','Homework & Assignments','School homework workflow','homework'],['📊','Reports & Analytics','Progress and performance','progress'],['🔔','Notices / Announcements','School notifications','notifications'],['🗓️','Class Timetable','Manage class schedules','timetable']]}
 };
 function activeDashboard(content){
  const active=content.querySelector('.fr-vschool-nav button.active');
  return !!active && /dashboard/i.test(active.textContent||'');
 }
 function decorate(){
  const content=document.getElementById('frVSchoolContent');if(!content)return;
  const nav=content.querySelector('.fr-vschool-nav');
  if(!nav)return;
  if(!activeDashboard(content)){nav.style.display='';return;}
  const roleChip=[...content.querySelectorAll('.fr-vschool-chip')].find(x=>/^(STUDENT|TEACHER|PARENT|ADMIN)$/.test((x.textContent||'').trim()));
  const role=(roleChip?.textContent||'').trim().toLowerCase();
  const cfg=roleConfig[role];if(!cfg)return;
  nav.style.display='none';
  const panel=content.querySelector('#frVSchoolTabPanel');if(!panel)return;
  if(panel.dataset.referenceDashboard===role)return;
  const head=content.querySelector('.fr-vschool-card');
  const headText=(head?.textContent||'').replace(/Refresh/g,'').trim();
  const parts=headText.split('·').map(x=>x.trim());
  const name=(parts[1]||'').replace(/\b(STUDENT|TEACHER|PARENT|ADMIN)\b/g,'').trim();
  const tiles=cfg.tiles.map(([icon,label,desc,tab])=>'<button type="button" class="fr-vschool-ref-tile" onclick="frVSchoolTab(\''+tab+'\')"><span class="ico">'+icon+'</span><span>'+label+'</span><small>'+desc+'</small></button>').join('');
  const flow=role==='teacher'
   ?[['Assign','Teacher creates homework'],['Notify','Students receive notice'],['Review','Check submissions'],['Improve','Update progress']]
   :role==='student'
   ?[['Learn','Open homework and timetable'],['Complete','Finish assigned tasks'],['Submit','Send work to teacher'],['Improve','Track marks and progress']]
   :role==='parent'
   ?[['Connect','Link child to parent account'],['Monitor','Check attendance and homework'],['Review','See marks and progress'],['Communicate','Message the teacher']]
   :[['Configure','Set up school members'],['Organize','Manage attendance and timetable'],['Monitor','Review homework and marks'],['Support','Handle enquiries and notices']];
  panel.dataset.referenceDashboard=role;
  panel.innerHTML='<section class="fr-vschool-ref-hero"><div class="fr-vschool-ref-avatar">'+cfg.icon+'</div><div><h3>Hello'+(name?', '+name:'')+' 👋</h3><p>'+cfg.title+' · School Management & Learning</p></div></section><h3 style="margin:14px 2px 8px;color:#193d75">'+cfg.title+' Quick Access</h3><div class="fr-vschool-ref-grid">'+tiles+'</div><section class="fr-vschool-ref-section"><h3>How Vidyalaya works</h3><div class="fr-vschool-ref-flow">'+flow.map((x,i)=>'<div><b>'+(i+1)+'. '+x[0]+'</b><small>'+x[1]+'</small></div>').join('')+'</div></section>';
 }
 const observer=new MutationObserver(()=>{try{decorate();}catch(e){console.warn('Vidyalaya dashboard presentation:',e);}});
 function init(){
  const content=document.getElementById('frVSchoolContent');if(content)observer.observe(content,{childList:true,subtree:true});
  document.addEventListener('click',e=>{if(e.target.closest('#frVSchoolContent .fr-vschool-nav button'))setTimeout(decorate,0);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
 window.frVSchoolApplyReferenceDashboard=decorate;
})();