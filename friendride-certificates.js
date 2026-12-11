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
     if(details)details.innerHTML='<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:12px 0"><div><b>'+esc(cert.partner_name)+'</b><br><small>'+esc(cert.partner_id)+' · '+esc(cert.service_category)+'</small><br><small>Certificate: '+esc(cert.certificate_number)+'<br>Mobile: '+esc(cert.partner_phone||'—')+'</small></div>'+(photo?'<img src="'+esc(photo)+'" alt="Partner photo" style="width:64px;height:64px;object-fit:cover;border-radius:12px">':'')+'</div><p class="muted">Issued: '+esc(new Date(cert.issued_at).toLocaleDateString('en-IN'))+' · Verification: '+esc(cert.status.toUpperCase())+'</p><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">'+(signature?'<img src="'+esc(signature)+'" alt="Partner signature" style="max-width:130px;max-height:65px;object-fit:contain;border:1px solid #dbe5ef;border-radius:8px;padding:5px">':'')+'<img src="'+esc(qr)+'" alt="Certificate verification QR" style="width:110px;height:110px"></div><div class="row" style="margin-top:12px"><button class="btn purple" type="button" id="frDownloadPartnerCertificate">Download / Save PDF</button><a class="btn light" href="'+esc(verifyUrl)+'" target="_blank" rel="noopener">Verify Certificate</a></div>';
     const preview=document.createElement('section');
     preview.id='frPartnerCertificatePreview';
     preview.setAttribute('aria-label','Issued FRIEND RIDE partner authorization certificate');
     preview.style.cssText='margin-top:16px;padding:22px;border:6px double #1c617c;border-radius:10px;background:#fff;color:#17334d;text-align:center;box-shadow:0 4px 18px rgba(20,55,80,.08)';
     preview.innerHTML='<div style="font-size:12px;letter-spacing:2px;font-weight:700;color:#0d6a83">FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div><div style="font-size:10px;color:#597487;margin-top:4px">CIN: U63122AP2026OPC129662</div><h2 style="font-size:22px;margin:14px 0 4px">PARTNER AUTHORIZATION CERTIFICATE</h2><div style="font-size:12px;color:#597487">Certificate of registration and service authorization</div><p style="margin:24px 0 6px">This is to certify that</p><div style="font-size:24px;font-weight:700;color:#0e526f">'+esc(cert.partner_name)+'</div><p style="line-height:1.8">Partner ID: <b>'+esc(cert.partner_id)+'</b><br>Mobile: <b>'+esc(cert.partner_phone||'—')+'</b><br>Approved as FRIEND RIDE <b>'+esc(cert.service_category)+'</b> partner.</p><p style="font-size:11px;color:#597487">Certificate No: '+esc(cert.certificate_number)+'<br>Issued: '+esc(new Date(cert.issued_at).toLocaleDateString('en-IN'))+'</p><div style="display:flex;justify-content:space-between;align-items:end;gap:12px;margin-top:24px;text-align:left;flex-wrap:wrap">'+(photo?'<div><img src="'+esc(photo)+'" alt="Partner photograph" style="width:76px;height:92px;object-fit:cover;border:1px solid #ccd8df"><div style="font-size:10px">Partner photograph</div></div>':'')+(signature?'<div><img src="'+esc(signature)+'" alt="Partner handwritten signature" style="max-width:130px;max-height:60px;object-fit:contain"><div style="font-size:10px">Partner signature</div></div>':'')+'<div style="text-align:center"><img src="'+esc(qr)+'" alt="Certificate verification QR" style="width:90px;height:90px"><div style="font-size:10px">Scan to verify</div></div></div><div style="margin-top:22px;text-align:right;font-size:11px"><b>For FRIENDRIDE TECHNOLOGIES PRIVATE LTD</b><br><span style="display:inline-block;border-top:1px solid #36556b;margin-top:25px;padding-top:5px">Authorized Signatory</span></div><div style="font-size:9px;color:#60798b;margin-top:16px">Valid only while online verification status is ACTIVE.</div>';
     details?.appendChild(preview);
     $('frDownloadPartnerCertificate')?.addEventListener('click',()=>printCertificate(cert,{photo,signature,qr,verifyUrl}));
     if(options.certificateWindow && !options.certificateWindow.closed) printCertificate(cert,{photo,signature,qr,verifyUrl},options.certificateWindow);
   }catch(error){
     if(options.certificateWindow && !options.certificateWindow.closed) options.certificateWindow.close();
     if(status)status.textContent='Certificate status could not be loaded: '+(error.message||'Please refresh.');
   }
 }
 function printCertificate(cert,assets,targetWindow){
   const w=targetWindow||window.open('','_blank','width=900,height=700');
   if(!w){alert('Allow pop-ups to download the certificate as PDF.');return;}
   const html='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(cert.certificate_number)+'</title><style>@page{size:A4;margin:18mm}body{font-family:Arial,sans-serif;color:#17334d;margin:0}.sheet{border:8px double #1c617c;padding:34px;min-height:720px;position:relative}.top{text-align:center;border-bottom:1px solid #b8ccd8;padding-bottom:18px}.brand{font-size:13px;letter-spacing:3px;font-weight:bold;color:#0d6a83}.title{font-size:28px;margin:16px 0 6px}.sub{color:#597487}.cin{font-size:11px;color:#597487;margin-top:5px}.body{font-size:16px;line-height:1.8;text-align:center;margin:35px 8px}.name{font-size:27px;font-weight:bold;color:#0e526f;border-bottom:1px solid #b8ccd8;display:inline-block;padding:4px 18px}.meta{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-top:55px}.photo{width:92px;height:108px;object-fit:cover;border:1px solid #ccd8df}.sig{max-width:145px;max-height:65px;object-fit:contain}.qr{width:112px;height:112px}.small{font-size:11px;color:#587083}.authorized{margin-top:34px;text-align:right;font-size:12px;color:#36556b}.signline{display:inline-block;width:190px;border-top:1px solid #36556b;margin-top:38px;padding-top:7px;text-align:center}.foot{text-align:center;margin-top:24px;font-size:10px;color:#60798b}@media print{button{display:none}}</style></head><body><main class="sheet"><header class="top"><div class="brand">FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div><div class="cin">CIN: U63122AP2026OPC129662</div><div class="title">PARTNER AUTHORIZATION CERTIFICATE</div><div class="sub">Certificate of registration and service authorization</div></header><section class="body">This is to certify that<br><div class="name">'+esc(cert.partner_name)+'</div><p>Partner ID: <b>'+esc(cert.partner_id)+'</b><br>Partner Phone: <b>'+esc(cert.partner_phone||'—')+'</b></p><p>has been approved as a FRIEND RIDE <b>'+esc(cert.service_category)+'</b> partner.</p><p class="small">Certificate No: '+esc(cert.certificate_number)+'<br>Issued: '+esc(new Date(cert.issued_at).toLocaleDateString('en-IN'))+'</p></section><section class="meta"><div>'+(assets.photo?'<img class="photo" src="'+esc(assets.photo)+'">':'')+'<p class="small">Partner photograph</p>'+(assets.signature?'<img class="sig" src="'+esc(assets.signature)+'">':'')+'<p class="small">Partner Signature</p></div><div style="text-align:center"><img class="qr" src="'+esc(assets.qr)+'"><p class="small">Scan to verify certificate</p></div></section><section class="authorized"><b>For FRIENDRIDE TECHNOLOGIES PRIVATE LTD</b><br><span class="signline">Authorized Signatory</span></section><footer class="foot">CIN: U63122AP2026OPC129662<br>FRIEND RIDE · '+esc(cert.certificate_number)+' · This certificate is valid only while its online verification status is ACTIVE.</footer></main><script>window.onload=()=>setTimeout(()=>window.print(),350);<\/script></body></html>';
   w.document.open();w.document.write(html);w.document.close();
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
