/* FRIEND RIDE Partner MOU & Certificate workflow.
   Uses existing OTP/session/admin approval flows. Does not modify OTP or push notifications. */
(function(){
 'use strict';
 const BUCKET='fr-partner-signatures';
 const MOU_VERSION='FR-MOU-2026-01';
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const sb=()=>window.frUnifiedSb||window.sb;
 const userNow=()=>{try{return currentUser||window.currentUser||null}catch(_e){return window.currentUser||null}};
 const profileNow=()=>{try{return currentProfile||window.currentProfile||{}}catch(_e){return window.currentProfile||{}}};
 const roleNow=()=>{try{return selectedRole||window.selectedRole||''}catch(_e){return window.selectedRole||''}};

 function toggleMouFields(role){
   const box=$('frMouRegistrationFields');
   if(box)box.classList.toggle('hide',!['driver','partner'].includes(String(role||'').toLowerCase()));
 }
 function ensureCertificateCard(role){
   const target=$(role==='driver'?'driverDashboard':'partnerDashboard');
   if(!target)return null;
   let card=$('frPartnerCertificateCard');
   if(!card){
     card=document.createElement('section');card.id='frPartnerCertificateCard';card.className='card';
     card.innerHTML='<h3>📜 Partner Authorization Certificate</h3><div id="frPartnerCertificateStatus" class="notice">Checking approval and certificate status…</div><div id="frPartnerCertificateDetails"></div>';
     const hero=target.querySelector('.card.hero');
     if(hero)hero.insertAdjacentElement('afterend',card);else target.prepend(card);
   }
   return card;
 }
 async function signedUrl(bucket,path){
   if(!path)return '';
   const {data,error}=await sb().storage.from(bucket).createSignedUrl(path,900);
   if(error)throw error;
   return data?.signedUrl||'';
 }
 async function refreshCertificate(options={}){
   const role=String(profileNow().role||roleNow()||'').toLowerCase();
   if(!['partner','driver'].includes(role)||!userNow()?.id)return;
   const card=ensureCertificateCard(role);if(!card)return;
   const status=$('frPartnerCertificateStatus'),details=$('frPartnerCertificateDetails');
   if(status)status.textContent='Checking approval and certificate status…';
   try{
     const client=sb();
     const {data:profile,error:profileError}=await client.from('profiles').select('partner_id,partner_approval_status,driver_approval_status,partner_mou_accepted_at,partner_mou_version').eq('id',userNow().id).single();
     if(profileError)throw profileError;
     const approval=role==='driver'?profile.driver_approval_status:profile.partner_approval_status;
     const {data:cert,error}=await client.from('fr_partner_certificates').select('certificate_number,verification_token,partner_id,partner_name,partner_phone,partner_role,service_category,profile_photo_path,signature_path,issued_at,status').eq('partner_user_id',userNow().id).maybeSingle();
     if(error)throw error;
     if(!cert){
       if(options.certificateWindow && !options.certificateWindow.closed) options.certificateWindow.close();
       if(status)status.textContent='Application status: '+String(approval||'pending').toUpperCase()+'. Your certificate will be issued automatically after Admin approval.';
       if(details){
         details.innerHTML='<p class="muted">Partner ID: <b>'+esc(profile.partner_id||'Assigned during registration')+'</b><br>MOU: '+(profile.partner_mou_accepted_at?'Accepted':'Not recorded')+' · '+esc(profile.partner_mou_version||MOU_VERSION)+'</p>'+
           (!profile.partner_mou_accepted_at?'<div class="notice"><b>Complete your Partner MOU</b><br>Upload your handwritten signature and accept the MOU. Your certificate will be issued automatically once Admin approval is complete.</div><div class="field"><label>Handwritten MOU signature</label><input id="frExistingMouSignature" type="file" accept="image/jpeg,image/png,image/webp"></div><label class="tiny"><input id="frExistingMouAccept" type="checkbox"> I accept the FRIEND RIDE Partner MOU *</label><button class="btn purple" id="frExistingMouSubmit" type="button">Submit MOU</button>':'');
         $('frExistingMouSubmit')?.addEventListener('click',async()=>{
           const certificateWindow=window.open('about:blank','_blank','width=900,height=700');
           const file=$('frExistingMouSignature')?.files?.[0];
           if(!$('frExistingMouAccept')?.checked){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Please accept the Partner MOU.');return;}
           if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Upload a JPG, PNG or WebP signature image up to 5 MB.');return;}
           const button=$('frExistingMouSubmit');button.disabled=true;button.textContent='Submitting…';
           try{
             const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
             const path=userNow().id+'/mou_signature_'+crypto.randomUUID()+'.'+ext;
             const {error:uploadError}=await client.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type});
             if(uploadError)throw uploadError;
             const {error:updateError}=await client.from('profiles').update({partner_signature_path:path,partner_mou_accepted_at:new Date().toISOString(),partner_mou_version:MOU_VERSION}).eq('id',userNow().id);
             if(updateError){await client.storage.from(BUCKET).remove([path]);throw updateError;}
             try{currentProfile.partner_signature_path=path;currentProfile.partner_mou_accepted_at=new Date().toISOString();currentProfile.partner_mou_version=MOU_VERSION;}catch(_e){}
             await refreshCertificate({certificateWindow});
           }catch(error){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('MOU submission failed: '+(error.message||error));button.disabled=false;button.textContent='Submit MOU';}
         });
       }
       return;
     }
     if(status)status.textContent=cert.status==='active'?'✓ Certificate issued and active':'Certificate status: '+String(cert.status).toUpperCase();
     const photo=await signedUrl(role==='driver'?'driver-profile-photos':'partner-profile-photos',cert.profile_photo_path).catch(()=> '');
     const signature=await signedUrl(BUCKET,cert.signature_path).catch(()=> '');
     const verifyUrl=location.origin+'/verify-partner.html?token='+encodeURIComponent(cert.verification_token);
     const qr='https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data='+encodeURIComponent(verifyUrl);

     const founderSignature='data:image/png;base64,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';
     if(details)details.innerHTML=buildPremiumCertificate(cert,{photo,signature,qr,verifyUrl,founderSignature})+
       '<div class="row" style="margin-top:12px"><button class="btn purple" type="button" id="frDownloadPartnerCertificate">Download / Save PDF</button><a class="btn light" href="'+esc(verifyUrl)+'" target="_blank" rel="noopener">Verify Certificate</a></div>';
     $('frDownloadPartnerCertificate')?.addEventListener('click',()=>printCertificate(cert,{photo,signature,qr,verifyUrl,founderSignature}));
     if(options.certificateWindow && !options.certificateWindow.closed) printCertificate(cert,{photo,signature,qr,verifyUrl,founderSignature},options.certificateWindow);
   }catch(error){
     if(options.certificateWindow && !options.certificateWindow.closed) options.certificateWindow.close();
     if(status)status.textContent='Certificate status could not be loaded: '+(error.message||'Please refresh.');
   }
 }

 function buildPremiumCertificate(cert,assets){
   const selected=String(cert.service_category||cert.partner_role||'').toLowerCase();
   const services=[
     {name:'Driver Partner',icon:'◉',keys:['driver','ride']},
     {name:'Delivery Partner',icon:'▣',keys:['delivery','goods','parcel']},
     {name:'Service Partner',icon:'▤',keys:['service','merchant','shop']},
     {name:'Vidyalaya',icon:'🎓',keys:['vidyalaya','education','teacher']},
     {name:'TASKO',icon:'⚒',keys:['tasko','task','home service']},
     {name:'Cycle Delivery',icon:'🚲',keys:['cycle','eco delivery']}
   ];
   const tiles=services.map(x=>{const active=x.keys.some(k=>selected.includes(k));return '<div class="fr-service-tile '+(active?'active':'')+'"><span class="fr-service-check">'+(active?'✓':'')+'</span><span class="fr-service-icon">'+x.icon+'</span><b>'+x.name+'</b></div>';}).join('');
   const logo=new URL('./friendride-logo.svg?v=4',location.href).href;
   const photo=assets.photo?'<img class="fr-partner-photo" src="'+esc(assets.photo)+'" alt="Partner photograph">':'<div class="fr-partner-photo fr-photo-placeholder">Partner Photo</div>';
   const partnerSig=assets.signature?'<img class="fr-partner-signature" src="'+esc(assets.signature)+'" alt="Partner handwritten signature">':'<div class="fr-partner-sign-line"></div>';
   const founder=assets.founderSignature;
   return '<style>'+
    '.fr-cert-poster{box-sizing:border-box;width:100%;max-width:760px;margin:14px auto;padding:14px;background:#fff;color:#101b3a;border:7px double #d5a32b;outline:2px solid #09295b;outline-offset:-13px;box-shadow:0 8px 25px #10264a22;font-family:Arial,sans-serif;position:relative;overflow:hidden}'+
    '.fr-cert-head{display:grid;grid-template-columns:112px 1fr 112px;gap:10px;align-items:center;text-align:center;border-bottom:2px solid #e5bd54;padding:7px 4px 12px}.fr-cert-logo{width:100%;max-height:78px;object-fit:contain}.fr-cert-company{font-size:clamp(17px,3vw,28px);font-weight:1000;color:#064a9c;line-height:1.05}.fr-cert-company small{display:block;color:#0b1d40;font-size:.66em;margin-top:4px}.fr-cert-cin{font-size:10px;color:#29384f;margin-top:5px}.fr-authorized-badge{border:3px double #0b2c60;border-radius:50%;width:100px;height:90px;margin:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#a31924;font-weight:900;font-size:13px;line-height:1.05}.fr-authorized-badge span{color:#c18b1b;letter-spacing:3px;margin-top:5px}'+
    '.fr-cert-ribbon{margin:12px auto 10px;text-align:center;background:#c91420;color:#fff;font-size:clamp(15px,2.6vw,23px);font-weight:1000;padding:9px 12px;border:3px solid #edbd42;text-shadow:0 1px 1px #69000a}.fr-cert-meta{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;font-weight:800;margin:8px 6px 12px}.fr-cert-meta b{color:#b21b22}'+
    '.fr-cert-main{display:grid;grid-template-columns:112px minmax(0,1fr) 112px;gap:10px;align-items:center;text-align:center;padding:3px 4px 10px}.fr-partner-photo{width:104px;height:124px;object-fit:cover;border:3px solid #d7dce5;border-radius:15px;padding:3px;background:#fff}.fr-photo-placeholder{display:grid;place-items:center;color:#6b7280;font-size:11px}.fr-cert-main .intro{font-family:Georgia,serif;font-style:italic;font-size:17px}.fr-partner-name{font-size:clamp(17px,3vw,25px);font-weight:1000;color:#101f58;line-height:1.1;margin:8px 0 5px}.fr-partner-line{font-size:12px;font-weight:700;line-height:1.6}.fr-partner-line strong{color:#b21b22}.fr-authorized-title{font-family:Georgia,serif;font-weight:1000;color:#c91e20;font-size:clamp(26px,5vw,42px);line-height:1;margin:8px 0 5px}.fr-cert-qr{width:104px;height:104px;object-fit:contain;border:2px solid #d5a32b;border-radius:9px;padding:3px}.fr-cert-qr-label{font-size:10px;font-weight:800;margin-top:3px}'+
    '.fr-cert-service-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border:2px solid #d9aa36;border-radius:15px;margin:9px 2px 12px;padding:6px 2px;background:#fffdf7}.fr-service-tile{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-right:1px solid #8b9ab3;padding:3px 2px;text-align:center;font-size:10px;color:#182746}.fr-service-tile:last-child{border-right:0}.fr-service-icon{font-size:22px;font-weight:900;line-height:1.2}.fr-service-check{width:16px;height:16px;border:1.5px solid #c4a34e;border-radius:3px;color:#118c3b;font-size:15px;font-weight:1000;line-height:14px}.fr-service-tile.active .fr-service-check{background:#fff5d8;border:2px solid #c18b1b}.fr-service-tile.active b{color:#a31320}'+
    '.fr-terms-title{background:#c91420;color:#fff;text-align:center;font-size:14px;font-weight:1000;padding:6px 10px;margin:7px auto -2px;width:74%;border:2px solid #e7b847}.fr-terms{border:2px solid #d9aa36;border-radius:14px;padding:13px 12px 9px;display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:11px;line-height:1.5}.fr-terms-col+.fr-terms-col{border-left:1px solid #aab4c3;padding-left:12px}.fr-terms p{margin:2px 0}.fr-terms i{font-style:normal;color:#159a43;font-weight:1000;font-size:14px;margin-right:6px}'+
    '.fr-cert-validity{text-align:center;font-size:12px;font-weight:700;margin:10px 0 5px}.fr-cert-validity b{display:block;color:#c51c25;font-size:15px;margin-top:3px}.fr-cert-signatures{display:grid;grid-template-columns:1fr 100px 1fr;gap:10px;align-items:end;margin:8px 5px 10px;text-align:center}.fr-sign-block{font-size:10px;font-weight:800}.fr-partner-signature{display:block;max-width:145px;max-height:48px;object-fit:contain;margin:0 auto 3px}.fr-partner-sign-line{width:80%;height:34px;border-bottom:1px solid #172b4e;margin:auto auto 4px}.fr-founder-signature{display:block;width:150px;max-width:100%;height:50px;object-fit:contain;margin:0 auto -2px}.fr-company-seal{width:82px;height:82px;border:4px double #bf2228;border-radius:50%;display:grid;place-items:center;color:#bf2228;font-size:10px;font-weight:1000;line-height:1.2;margin:auto;outline:2px solid #e9c45e;outline-offset:3px}.fr-company-seal strong{font-size:25px;display:block}.fr-sign-name{font-size:12px;color:#112d63;font-weight:1000}.fr-cert-footer{background:#092b5e;color:#fff;border-radius:18px;padding:9px 7px;display:flex;justify-content:space-around;gap:5px;flex-wrap:wrap;text-align:center;font-size:10px;font-weight:700;margin-top:9px}.fr-cert-footer span{overflow-wrap:anywhere}.fr-cert-smallprint{text-align:center;color:#43536b;font-size:9px;margin:6px 0 0}'+
    '@media(max-width:520px){.fr-cert-poster{padding:9px;border-width:5px}.fr-cert-head{grid-template-columns:68px 1fr 70px;gap:4px}.fr-cert-logo{max-height:58px}.fr-authorized-badge{width:68px;height:65px;font-size:9px}.fr-cert-main{grid-template-columns:72px minmax(0,1fr) 72px;gap:4px}.fr-partner-photo{width:68px;height:88px}.fr-cert-qr{width:68px;height:68px}.fr-cert-main .intro{font-size:13px}.fr-partner-line{font-size:10px}.fr-cert-service-grid{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:7px}.fr-service-tile:nth-child(3){border-right:0}.fr-service-tile:nth-child(n+4){border-top:1px solid #d0d5df;padding-top:7px}.fr-service-tile:nth-child(6){border-right:0}.fr-terms{font-size:9px;gap:6px;padding:8px}.fr-terms-title{font-size:11px;width:90%}.fr-cert-signatures{grid-template-columns:1fr 60px 1fr;gap:4px}.fr-company-seal{width:55px;height:55px;font-size:7px}.fr-company-seal strong{font-size:18px}.fr-founder-signature{height:36px}.fr-sign-name{font-size:9px}.fr-cert-footer{font-size:8px}}'+
    '</style><section class="fr-cert-poster"><header class="fr-cert-head"><img class="fr-cert-logo" src="'+esc(logo)+'" alt="FRIEND RIDE logo"><div><div class="fr-cert-company">FRIENDRIDE<small>TECHNOLOGIES PRIVATE LTD</small></div><div class="fr-cert-cin">CIN: U63122AP2026OPC129662</div></div><div class="fr-authorized-badge">AUTHORIZED<br>PARTNER<span>★ ★ ★</span></div></header>'+
    '<div class="fr-cert-ribbon">PARTNER AGREEMENT &amp; CERTIFICATE (MOU)</div><div class="fr-cert-meta"><span>Certificate No: <b>'+esc(cert.certificate_number)+'</b></span><span>Date of Issue: <b>'+esc(new Date(cert.issued_at).toLocaleDateString("en-IN"))+'</b></span></div>'+
    '<div class="fr-cert-main"><div>'+photo+'</div><div><div class="intro">This is to Certify that</div><div class="fr-partner-name">'+esc(cert.partner_name)+'</div><div class="fr-partner-line">Partner ID: <strong>'+esc(cert.partner_id)+'</strong> &nbsp; | &nbsp; Mobile: '+esc(cert.partner_phone||"—")+'</div><div class="intro" style="margin-top:7px">has been onboarded and accepted as an</div><div class="fr-authorized-title">AUTHORIZED PARTNER</div><div style="font-weight:800;font-size:12px">with FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div><div style="font-size:11px;font-style:italic;margin-top:4px">under a Mutual Understanding Agreement (MOU) to provide services</div></div><div style="text-align:center"><img class="fr-cert-qr" src="'+esc(assets.qr)+'" alt="QR Code"><div class="fr-cert-qr-label">Scan &amp; Verify<br>Certificate</div></div></div>'+
    '<div class="fr-cert-service-grid">'+tiles+'</div><div class="fr-terms-title">KEY TERMS OF MOU (PARTNER POLICIES)</div><div class="fr-terms"><div class="fr-terms-col"><p><i>✔</i> Operate on the Friendride.in platform as a registered partner.</p><p><i>✔</i> Follow platform guidelines, safety and service quality standards.</p><p><i>✔</i> Maintain valid documents and business proofs.</p><p><i>✔</i> Ensure timely, safe and customer-friendly service delivery.</p></div><div class="fr-terms-col"><p><i>✔</i> Comply with applicable laws, GST and local regulations.</p><p><i>✔</i> Adhere to pricing, commission and settlement policies.</p><p><i>✔</i> Maintain professional conduct with customers and platform.</p><p><i>✔</i> Partnership is non-exclusive and subject to company policy.</p></div></div>'+
    '<div class="fr-cert-validity">This MOU is valid from '+esc(new Date(cert.issued_at).toLocaleDateString("en-IN"))+' and remains in force as per the terms &amp; policies of<b>FRIENDRIDE TECHNOLOGIES PRIVATE LTD.</b></div>'+
    '<div class="fr-cert-signatures"><div class="fr-sign-block">'+partnerSig+'Partner Signature<br>(Accepted &amp; Agreed)</div><div class="fr-company-seal"><div>FRIENDRIDE<strong>R</strong>PRIVATE LTD</div></div><div class="fr-sign-block"><img class="fr-founder-signature" src="'+founder+'" alt="Authorized signatory signature"><div class="fr-sign-name">Ginni Prasanth Reddy</div>Authorized Signatory<br>For FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div></div>'+
    '<footer class="fr-cert-footer"><span>☎ +91 83091 99911</span><span>✉ support@friendride.in</span><span>✉ noreply@friendride.in</span><span>⌖ www.friendride.in</span></footer><div class="fr-cert-smallprint">Certificate is valid only while online verification status is ACTIVE · '+esc(cert.certificate_number)+'</div></section>';
 }

 function printCertificate(cert,assets,targetWindow){
   const w=targetWindow||window.open('','_blank','width=1000,height=800');
   if(!w){alert('Allow pop-ups to download the certificate as PDF.');return;}
   const markup=buildPremiumCertificate(cert,assets);
   w.document.open();
   w.document.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(cert.certificate_number)+'</title><style>@page{size:A4 landscape;margin:7mm}html,body{margin:0;background:#fff;font-family:Arial,sans-serif}body{padding:0}.fr-cert-poster{width:100%!important;max-width:none!important;margin:0!important;min-height:180mm;box-shadow:none!important;break-inside:avoid}.fr-cert-head{grid-template-columns:112px 1fr 112px!important}.fr-cert-main{grid-template-columns:112px minmax(0,1fr) 112px!important}.fr-cert-service-grid{grid-template-columns:repeat(6,minmax(0,1fr))!important}.fr-service-tile:nth-child(n){border-top:0!important}.fr-service-tile:nth-child(3){border-right:1px solid #8b9ab3!important}.fr-service-tile:last-child{border-right:0!important}.fr-terms{grid-template-columns:1fr 1fr!important}.fr-cert-signatures{grid-template-columns:1fr 100px 1fr!important}.fr-cert-footer{flex-wrap:nowrap!important;font-size:9px!important}@media print{button{display:none}}</style></head><body>'+markup+'<script>window.onload=()=>setTimeout(()=>window.print(),500);<\/script></body></html>');
   w.document.close();
 }
 async function decorateAdminQueue(){
   if(String(roleNow()||'')!=='admin'||!window.currentUser?.id)return;
   const box=$('partnerApprovalList');if(!box)return;
   let host=$('frAdminPartnerMouAudit');
   if(!host){host=document.createElement('div');host.id='frAdminPartnerMouAudit';box.prepend(host);}
   host.textContent='Loading MOU signatures and Partner IDs…';
   try{
     const {data,error}=await sb().from('profiles').select('id,full_name,business_name,phone,partner_category,partner_id,partner_signature_path,partner_mou_accepted_at,partner_mou_version,partner_approval_status').eq('role','partner').order('created_at',{ascending:false}).limit(100);
     if(error)throw error;
     host.innerHTML='';
     (data||[]).forEach(async p=>{
       const card=document.createElement('article');card.className='card';card.style.cssText='margin:10px 0;padding:12px;border:1px solid #dce8ef;border-radius:12px';
       const h=document.createElement('b');h.textContent=(p.business_name||p.full_name||'Partner')+' · '+String(p.partner_approval_status||'pending').toUpperCase();
       const meta=document.createElement('p');meta.style.cssText='font-size:12px;line-height:1.6;color:#52697b';meta.textContent='Partner ID: '+(p.partner_id||'Not assigned')+' | Owner: '+(p.full_name||'—')+' | Phone: '+(p.phone||'—')+' | MOU: '+(p.partner_mou_accepted_at?'Accepted ('+(p.partner_mou_version||'version not set')+')':'Not accepted');
       card.append(h,meta);
       if(p.partner_signature_path){
         try{const url=await signedUrl(BUCKET,p.partner_signature_path);const img=document.createElement('img');img.src=url;img.alt='Partner handwritten MOU signature';img.style.cssText='max-width:170px;max-height:75px;object-fit:contain;border:1px solid #dbe5ef;border-radius:8px;padding:5px';card.appendChild(img);}catch(_e){}
       }
       host.appendChild(card);
     });
     if(!data?.length)host.textContent='No partner MOU records found.';
   }catch(error){host.textContent='MOU audit details unavailable: '+(error.message||'Admin permission required.');}
 }
 function bind(){
   const originalOpen=window.openAuth;
   if(typeof originalOpen==='function'&&!originalOpen.__frMouWrapped){
     const wrapped=function(mode,role){const r=role||window.selectedRole||'customer';const result=originalOpen.apply(this,arguments);toggleMouFields(r);return result;};
     wrapped.__frMouWrapped=true;window.openAuth=wrapped;
   }
   const originalChoose=window.chooseRole;
   if(typeof originalChoose==='function'&&!originalChoose.__frMouWrapped){
     const wrapped=function(role){const result=originalChoose.apply(this,arguments);toggleMouFields(role);return result;};
     wrapped.__frMouWrapped=true;window.chooseRole=wrapped;
   }
   const originalAccept=window.acceptSession;
   if(typeof originalAccept==='function'&&!originalAccept.__frCertWrapped){
     const wrapped=async function(user){const result=await originalAccept.apply(this,arguments);await refreshCertificate();return result;};
     wrapped.__frCertWrapped=true;window.acceptSession=wrapped;
   }
   const originalShow=window.showPage;
   if(typeof originalShow==='function'&&!originalShow.__frCertWrapped){
     const wrapped=function(id){const result=originalShow.apply(this,arguments);if(id==='partnerDashboard'||id==='driverDashboard')refreshCertificate();if(id==='partnerApprovals')decorateAdminQueue();return result;};
     wrapped.__frCertWrapped=true;window.showPage=wrapped;
   }
   const originalLoad=window.loadPartnerApprovals;
   if(typeof originalLoad==='function'&&!originalLoad.__frCertWrapped){
     const wrapped=async function(){const result=await originalLoad.apply(this,arguments);await decorateAdminQueue();return result;};
     wrapped.__frCertWrapped=true;window.loadPartnerApprovals=wrapped;
   }
   toggleMouFields(window.selectedRole||'customer');
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 window.frRefreshPartnerCertificate=refreshCertificate;
})();
