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

     const founderSignature='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANwAAABJCAQAAAD8+ID6AAAEoklEQVR42u1c0ZbcIAjVnvn/X7YP22yiAoKAwan3od3JJBG8goA6OZXUIlefCnDt4ODg4ODg4ODg4ODg4ODg4ODg4ODg4OAgLL6nlHWX7r5HJwL7K1mQ69E0M675RlNPAqw8HtH2zGX6vK2RuiP6rsjdHV8IqzF5ddOKMc4dvWWRPFyJs6VEOosryBXP7tp1fdBY4nniYGdVfv/16FqZXb9B7rJhNUMcb34p5uLHt7UiuKqElDje/JIdhI1PGwVzuWXErQxBoJZ3pe3WwUwDPnHS+cXS5vagbaGjTOmPUKivnvANkAVXVeBY3BxpthniHrSN9TDDmLgIHbcDbWXyu0mMiHubtjjVDw6grcT49yrQxEWgbSeU5v8LDukRRdzbtF1KxwdMS061xzDVBCfufScV295w6Zb0Gkbc+7Qt7AQh5APKoTdh4iLQhs8XcVAX1+FlGyd5IeIiuSh44WiX5KQkt0ihJ07fkL7Kgq8/XMtGkewOkpq+w0D6lrh52qzslFo0uiO1qKBKXqZy18TN0GZfTKY7ISLoPrhpM8znelfJ6y5IgEx8x39nm/3sBFzmSyMz6p7E8X00JeycH4+R7NvCdSC2Fke93i8wX0WbXdgEvSETzzhGlePXt2YOPTGXnEpD7Llu0LhweXhRuqct8DtwZFsXRrOYfL8uRBulqmdEObJHr7Z51Datf+DLA8DNXALw3zVjbbrxmxmDjs4SeeEFndS0d0omqH9v/NQfFVjjJL1mwjqQgKjDWy+MK+33nAgcX3NIF3F6JyCPoGLSlpq/xq1j3Ys53vwohNGttc9VsDn0Mdup/I6wog0PqMYzmyzDxU8KZII2duT+Gd8y1RmWz6xIFmaLB+28XsuKyZyrZ6F2h9rqLa6mgB8hSWiTOlS79IK2twJ+4q14w8tWbLmfedxsadneFuqsSWaZGm3kul/SZZG0BfhLKK/G4mZdmCRvoQPljNwPRYZwuE+7Rrxbe5oye7CYlNK1x6z4qbOkq+DR288JbVj9vB8rSvWkYjTip8th+aS0qXzCpxGFC13AMB/BlSoUwGmD3vx0animdrXyDDtstiOYngOvVwckY8bn9BtHMdiuebT93FmQe7BPltoZHyXGxyEsABZjWaydS2krwB0SucovlVBQpO1o/oAUod+6MA6NbdLgFvwqJ2dJhSvjs45hv3HVibSU6gQcO7/tvaHA9o1Se8surt+Rsh+0ReY6qmtV5IpKYaSG9PtxlLrwKEbTgk+JLqUEr4DPq8bJznwT47se8bSkfsHJSwrbFojNiFAedwfZa/eAcDI8jtVD85a/8/IbFCyLGz4wFHs12mWSey8VnADYk+Y3JIhqjOVveYmX36fewXt+xQ7+FacaGMs6+2L1pr7x5ocFcsYhjlvujSShzMeYrqRYroDrkYlv3qKOswmYp5Hj2QEN4KKtnXuIEOEG2mm91lVyNse9CXwhx+bdy3514X+BJ2Ee70o2xMnUxtP6NxxReJeIwcriNlAVQOTz5QOsdpWcRczV0mxE1w3ur+dZIpJ7ynvS9gZx0U9xb4I3LC6lvqJwIISeOPksITnNeYBAT9xMl/e77Q+E+AuQSmDsSzecSgAAAABJRU5ErkJggg==';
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
