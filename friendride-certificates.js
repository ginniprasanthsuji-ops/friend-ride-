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
   let card=$('frPartnerCertificateCard');
   if(!card){
     card=document.createElement('section');card.id='frPartnerCertificateCard';card.className='card';
     card.style.cssText='position:relative;z-index:1;width:100%;max-width:100%;max-height:none;overflow:visible;box-sizing:border-box;margin:20px 0 28px;padding:14px;background:#fff;border:2px solid #d6a63a;border-radius:16px;box-shadow:0 6px 20px #061b3b18;scroll-margin-bottom:24px';
     card.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:#102b5b">📜 MOU Certificate</h3><button type="button" id="frCertificateToggle" class="btn light" aria-expanded="false">View Certificate</button></div><div id="frPartnerCertificateBody" hidden><div id="frPartnerCertificateStatus" class="notice">Checking approval and certificate status…</div><div id="frPartnerCertificateDetails"></div></div>';
   }
   // Force the non-floating dashboard layout on both new and already-existing cards.
   card.style.setProperty('position','static','important');
   card.style.setProperty('inset','auto','important');
   card.style.setProperty('right','auto','important');
   card.style.setProperty('bottom','auto','important');
   card.style.setProperty('left','auto','important');
   card.style.setProperty('top','auto','important');
   card.style.setProperty('transform','none','important');
   card.style.setProperty('z-index','1','important');
   card.style.setProperty('width','100%','important');
   card.style.setProperty('max-width','100%','important');
   card.style.setProperty('max-height','none','important');
   card.style.setProperty('overflow','visible','important');
   card.style.setProperty('box-sizing','border-box','important');
   card.style.setProperty('margin','22px 0 36px','important');
   card.style.setProperty('display','block','important');
   card.style.setProperty('clear','both','important');
   card.style.setProperty('scroll-margin-bottom','36px','important');
   const dashboard=document.getElementById(String(role||'').toLowerCase()==='driver'?'driverDashboard':'partnerDashboard');
   // Append as the final dashboard child, never as a body-level floating overlay.
   if(dashboard) {
     dashboard.appendChild(card);
     dashboard.style.setProperty('padding-bottom','calc(160px + env(safe-area-inset-bottom))','important');
   }
   const toggle=card.querySelector('#frCertificateToggle');
   if(toggle && !toggle.dataset.frBound){
     toggle.dataset.frBound='1';
     toggle.addEventListener('click',()=>{const body=card.querySelector('#frPartnerCertificateBody');if(!body)return;body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));toggle.textContent=body.hidden?'View Certificate':'Hide Certificate';});
   }
   return card;
 }
 async function signedUrl(bucket,path){
   if(!path)return '';
   const {data,error}=await sb().storage.from(bucket).createSignedUrl(path,900);
   if(error)throw error;
   return data?.signedUrl||'';
 }
 function addSignaturePad(container,label,id){
   const wrap=document.createElement('div');wrap.className='field';
   const title=document.createElement('label');title.textContent=label||'Draw your handwritten signature';
   const canvas=document.createElement('canvas');canvas.id=id||'frMouSignatureCanvas';canvas.width=900;canvas.height=240;
   canvas.style.cssText='display:block;width:100%;height:150px;border:1px solid #b9bfd0;border-radius:10px;background:#fff;touch-action:none';
   const hint=document.createElement('small');hint.className='muted';hint.textContent='Sign inside the box using your finger or mouse. Use Clear to start again.';
   const clear=document.createElement('button');clear.type='button';clear.className='btn light';clear.textContent='Clear Signature';clear.style.width='auto';
   wrap.append(title,canvas,hint,clear);container.appendChild(wrap);
   const ctx=canvas.getContext('2d');ctx.strokeStyle='#111827';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';
   let drawing=false,hasInk=false;
   const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};};
   canvas.addEventListener('pointerdown',e=>{drawing=true;canvas.setPointerCapture?.(e.pointerId);const p=point(e);ctx.beginPath();ctx.moveTo(p.x,p.y);});
   canvas.addEventListener('pointermove',e=>{if(!drawing)return;const p=point(e);ctx.lineTo(p.x,p.y);ctx.stroke();hasInk=true;});
   const stop=()=>{drawing=false;};
   canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
   clear.addEventListener('click',()=>{ctx.clearRect(0,0,canvas.width,canvas.height);hasInk=false;});
   return {canvas,hasInk:()=>hasInk,blob:()=>new Promise(resolve=>canvas.toBlob(resolve,'image/png'))};
 }
 function attachRegistrationSignaturePad(){
   const input=$('regPartnerSignature');if(!input||input.dataset.frPadReady)return;
   input.dataset.frPadReady='1';
   const host=input.closest('.field')||input.parentElement;
   const pad=addSignaturePad(host,'Or draw your signature here (upload OR draw)','frRegistrationSignatureCanvas');
   const help=document.createElement('small');help.className='muted';help.textContent='A drawn signature is saved securely as your MOU signature. Uploading an image is optional if you sign above.';
   host.appendChild(help);
   pad.canvas.addEventListener('pointerup',async()=>{
     if(!pad.hasInk())return;
     const blob=await pad.blob();if(!blob)return;
     const file=new File([blob],'mou-signature.png',{type:'image/png'});
     try{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;}catch(_e){}
   });
 }
 async function attachCertificateMediaRepair(details,profile,cert,role,client,mediaStatus={}){
   const isDriver=role==='driver';
   const photoBucket=isDriver?'driver-profile-photos':'partner-profile-photos';
   const currentPhotoPath=mediaStatus.photo?((isDriver?profile.driver_profile_photo_path:profile.partner_profile_photo_path)||cert.profile_photo_path||''):'';
   const currentSignaturePath=mediaStatus.signature?((isDriver?profile.driver_signature_path:profile.partner_signature_path)||cert.signature_path||''):'';
   const panel=document.createElement('section');panel.className='card';panel.style.border='2px solid #d6a63a';
   panel.innerHTML='<h3>Certificate Photo & Signature</h3><p class="muted">Existing saved images are reused. Upload only what is missing or needs replacement.</p>';
   let photoInput=null,signatureInput=null,pad=null;
   if(!currentPhotoPath){
     const f=document.createElement('div');f.className='field';f.innerHTML='<label>Profile Photo Image (required)</label><input type="file" accept="image/jpeg,image/png,image/webp" required>';photoInput=f.querySelector('input');panel.appendChild(f);
   }else{
     const row=document.createElement('p');row.className='muted';row.textContent='✓ Profile photo already saved and will be used on the certificate.';panel.appendChild(row);
     const change=document.createElement('label');change.className='field';change.innerHTML='Replace Profile Photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp">';photoInput=change.querySelector('input');panel.appendChild(change);
   }
   if(!currentSignaturePath){
     const f=document.createElement('div');f.className='field';f.innerHTML='<label>Handwritten Signature Image (required)</label><input type="file" accept="image/jpeg,image/png,image/webp">';signatureInput=f.querySelector('input');panel.appendChild(f);
     const padHost=document.createElement('div');padHost.className='field';panel.appendChild(padHost);pad=addSignaturePad(padHost,'Or draw your handwritten signature','frCertificateSignatureCanvas');
   }else{
     const row=document.createElement('p');row.className='muted';row.textContent='✓ Handwritten signature already saved and will be used on the certificate.';panel.appendChild(row);
     const change=document.createElement('label');change.className='field';change.innerHTML='Replace Signature (optional)<input type="file" accept="image/jpeg,image/png,image/webp">';signatureInput=change.querySelector('input');panel.appendChild(change);
     const padHost=document.createElement('div');padHost.className='field';panel.appendChild(padHost);pad=addSignaturePad(padHost,'Or draw a replacement signature (optional)','frCertificateSignatureCanvas');
   }
   const save=document.createElement('button');save.type='button';save.className='btn purple';save.textContent='Save & Update Certificate';panel.appendChild(save);details.prepend(panel);
   save.addEventListener('click',async()=>{
     save.disabled=true;save.textContent='Saving securely…';const uploaded=[];
     try{
       const upload=async(bucket,kind,file)=>{if(!file)return null;const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=userNow().id+'/'+kind+'_'+crypto.randomUUID()+'.'+ext;const {error}=await client.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;uploaded.push({bucket,path});return path;};
       let photoPath=currentPhotoPath;
       const photoFile=photoInput?.files?.[0]||null;
       if(photoFile){if(!/^image\/(jpeg|png|webp)$/.test(photoFile.type)||photoFile.size>3*1024*1024)throw new Error('Profile photo must be JPG, PNG or WebP up to 3 MB.');photoPath=await upload(photoBucket,'profile',photoFile);}
       if(!photoPath)throw new Error('Please choose a profile photo.');
       let signaturePath=currentSignaturePath;
       const signatureFile=signatureInput?.files?.[0]||null;
       if(signatureFile){if(!/^image\/(jpeg|png|webp)$/.test(signatureFile.type)||signatureFile.size>5*1024*1024)throw new Error('Signature image must be JPG, PNG or WebP up to 5 MB.');signaturePath=await upload(BUCKET,'mou_signature',signatureFile);}
       else if(pad?.hasInk()){const blob=await pad.blob();if(!blob)throw new Error('Could not read the drawn signature. Please draw again.');signaturePath=await upload(BUCKET,'mou_signature',new File([blob],'mou-signature.png',{type:'image/png'}));}
       if(!signaturePath)throw new Error('Please upload or draw your handwritten signature.');
       // Certificate rows are admin-issued/read-only under RLS; update only the caller's own profile media paths.
       const updates={};if(photoPath!==currentPhotoPath){if(isDriver)updates.driver_profile_photo_path=photoPath;else updates.partner_profile_photo_path=photoPath;}
       if(signaturePath!==currentSignaturePath){if(isDriver)updates.driver_signature_path=signaturePath;else updates.partner_signature_path=signaturePath;}
       if(Object.keys(updates).length){const {error}=await client.from('profiles').update(updates).eq('id',userNow().id);if(error)throw error;}
       await refreshCertificate({role});
     }catch(error){for(const item of uploaded){try{await client.storage.from(item.bucket).remove([item.path]);}catch(_e){}}alert('Could not save certificate details: '+(error.message||error));save.disabled=false;save.textContent='Save & Update Certificate';}
   });
 }
 async function refreshCertificate(options={}){
   const role=String(options.role||profileNow().role||roleNow()||'').toLowerCase();
   if(!['partner','driver'].includes(role)||!userNow()?.id)return;
   const card=ensureCertificateCard(role);if(!card)return;
   const status=$('frPartnerCertificateStatus'),details=$('frPartnerCertificateDetails');
   if(status)status.textContent='Checking approval and certificate status…';
   try{
     const client=sb();
     const {data:profile,error:profileError}=await client.from('profiles').select('partner_id,partner_approval_status,driver_approval_status,partner_mou_accepted_at,partner_mou_version,full_name,business_name,phone,partner_category,partner_profile_photo_path,driver_profile_photo_path,partner_signature_path,driver_signature_path').eq('id',userNow().id).single();
     if(profileError)throw profileError;
     const approval=role==='driver'?profile.driver_approval_status:profile.partner_approval_status;
     const {data:cert,error}=await client.from('fr_partner_certificates').select('certificate_number,verification_token,partner_id,partner_name,partner_phone,partner_role,service_category,profile_photo_path,signature_path,issued_at,status').eq('partner_user_id',userNow().id).maybeSingle();
     if(error)throw error;
     if(!cert){
       if(options.certificateWindow && !options.certificateWindow.closed) options.certificateWindow.close();
       if(status){const approved=String(approval||'pending').toLowerCase()==='approved';status.textContent=approved?'✓ Account APPROVED. No separate MOU or certificate approval is required. Your MOU certificate is generated automatically from your account approval.':'Application status: '+String(approval||'pending').toUpperCase()+'. Your certificate will be generated automatically after account approval and MOU acceptance/signature.';}
       if(details){
         const isDriver=role==='driver';
        const photoBucket=isDriver?'driver-profile-photos':'partner-profile-photos';
        const profilePhotoPath=isDriver?profile.driver_profile_photo_path:profile.partner_profile_photo_path;
        const profileSignaturePath=isDriver?(profile.driver_signature_path||profile.partner_signature_path):profile.partner_signature_path;
        let existingPhotoUrl='',existingSignatureUrl='';
        try{if(profilePhotoPath)existingPhotoUrl=await signedUrl(photoBucket,profilePhotoPath);}catch(_e){}
        try{if(profileSignaturePath)existingSignatureUrl=await signedUrl(BUCKET,profileSignaturePath);}catch(_e){}
        const photoReady=!!existingPhotoUrl,signatureReady=!!existingSignatureUrl;
        details.innerHTML='<p class="muted">Partner ID: <b>'+esc(profile.partner_id||'Assigned during registration')+'</b><br>MOU: '+(profile.partner_mou_accepted_at?'Accepted':'Not recorded')+' · '+esc(profile.partner_mou_version||MOU_VERSION)+'</p>'+
          (!profile.partner_mou_accepted_at?'<div class="notice"><b>Complete your Partner MOU</b><br>Saved profile photo/signature will be reused automatically. Add only missing items, then accept the MOU.</div>'+
          (photoReady?'<p class="muted">✓ Existing profile photo found and will be reused.</p>':'<div class="field"><label>1. Profile Photo Image (required)</label><input id="frExistingMouPhoto" type="file" accept="image/jpeg,image/png,image/webp" required></div>')+
          (signatureReady?'<p class="muted">✓ Existing handwritten signature found and will be reused.</p>':'<div class="field"><label>2. Handwritten Signature Image (upload OR draw)</label><input id="frExistingMouSignature" type="file" accept="image/jpeg,image/png,image/webp"></div><div id="frExistingMouPadHost" class="field"></div>')+
          '<label class="tiny"><input id="frExistingMouAccept" type="checkbox"> I accept the FRIEND RIDE Partner MOU *</label><button class="btn purple" id="frExistingMouSubmit" type="button">Submit MOU</button>':'');
        const mouPadHost=$('frExistingMouPadHost');
        const mouPad=mouPadHost?addSignaturePad(mouPadHost,'Or draw your handwritten signature','frExistingMouSignatureCanvas'):null;
        $('frExistingMouSubmit')?.addEventListener('click',async()=>{
          const certificateWindow=window.open('about:blank','_blank','width=1200,height=850');
          const photoFile=$('frExistingMouPhoto')?.files?.[0]||null;
          const signatureFile=$('frExistingMouSignature')?.files?.[0]||null;
          if(!$('frExistingMouAccept')?.checked){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Please accept the Partner MOU.');return;}
          if(!photoReady&&!photoFile){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Please upload the Profile Photo Image.');return;}
          if(photoFile&&(!['image/jpeg','image/png','image/webp'].includes(photoFile.type)||photoFile.size>3*1024*1024)){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Profile photo must be JPG, PNG or WebP up to 3 MB.');return;}
          if(!signatureReady&&!signatureFile&&!mouPad?.hasInk()){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Please upload or draw your handwritten signature.');return;}
          if(signatureFile&&(!['image/jpeg','image/png','image/webp'].includes(signatureFile.type)||signatureFile.size>5*1024*1024)){if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('Signature must be JPG, PNG or WebP up to 5 MB.');return;}
          const button=$('frExistingMouSubmit');button.disabled=true;button.textContent='Submitting…';
          const uploadedPaths=[];
          try{
            let photoPath=photoReady?profilePhotoPath:null;
            if(photoFile){const ext=photoFile.type==='image/png'?'png':photoFile.type==='image/webp'?'webp':'jpg';photoPath=userNow().id+'/profile_'+crypto.randomUUID()+'.'+ext;const {error}=await client.storage.from(photoBucket).upload(photoPath,photoFile,{upsert:false,contentType:photoFile.type});if(error)throw error;uploadedPaths.push({bucket:photoBucket,path:photoPath});}
            let signaturePath=signatureReady?profileSignaturePath:null;
            let signatureUpload=signatureFile;
            if(!signatureUpload&&mouPad?.hasInk()){const blob=await mouPad.blob();if(!blob)throw new Error('Could not read the drawn signature. Please draw again.');signatureUpload=new File([blob],'mou-signature.png',{type:'image/png'});}
            if(signatureUpload){const ext=signatureUpload.type==='image/png'?'png':signatureUpload.type==='image/webp'?'webp':'jpg';signaturePath=userNow().id+'/mou_signature_'+crypto.randomUUID()+'.'+ext;const {error}=await client.storage.from(BUCKET).upload(signaturePath,signatureUpload,{upsert:false,contentType:signatureUpload.type});if(error)throw error;uploadedPaths.push({bucket:BUCKET,path:signaturePath});}
            const profileUpdates={partner_mou_accepted_at:new Date().toISOString(),partner_mou_version:MOU_VERSION};
            if(role==='driver'){if(signaturePath)profileUpdates.driver_signature_path=signaturePath;if(photoPath)profileUpdates.driver_profile_photo_path=photoPath;}
            else{if(signaturePath)profileUpdates.partner_signature_path=signaturePath;if(photoPath)profileUpdates.partner_profile_photo_path=photoPath;}
            const {error:updateError}=await client.from('profiles').update(profileUpdates).eq('id',userNow().id);
            if(updateError)throw updateError;
            try{Object.assign(currentProfile,profileUpdates);}catch(_e){}
            await refreshCertificate({certificateWindow,role});
          }catch(error){for(const item of uploadedPaths){try{await client.storage.from(item.bucket).remove([item.path]);}catch(_e){}}if(certificateWindow&&!certificateWindow.closed)certificateWindow.close();alert('MOU submission failed: '+(error.message||error));button.disabled=false;button.textContent='Submit MOU';}
        });
       }
       return;
     }
     cert.partner_name=cert.partner_name||profile.business_name||profile.full_name||'FRIEND RIDE Partner';
     cert.partner_phone=cert.partner_phone||profile.phone||'';
     cert.profile_photo_path=(role==='driver'?profile.driver_profile_photo_path:profile.partner_profile_photo_path)||cert.profile_photo_path||'';
     cert.signature_path=(role==='driver'?(profile.driver_signature_path||profile.partner_signature_path):profile.partner_signature_path)||cert.signature_path||'';
     cert.service_category=cert.service_category||profile.partner_category||'';
     if(status)status.textContent=cert.status==='active'?'✓ Certificate issued and active':'Certificate status: '+String(cert.status).toUpperCase();
     const photo=cert.profile_photo_path?await signedUrl(role==='driver'?'driver-profile-photos':'partner-profile-photos',cert.profile_photo_path):'';
     const signature=cert.signature_path?await signedUrl(BUCKET,cert.signature_path):'';
     if(!photo||!signature){if(status)status.textContent='Certificate media is incomplete: '+(!photo?'profile photo ':'')+(!signature?'handwritten signature':'')+'. Please save the missing image below.';}
     const verifyUrl=location.origin+'/verify-partner.html?token='+encodeURIComponent(cert.verification_token);
     const qr='https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data='+encodeURIComponent(verifyUrl);

     const founderSignature='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKoAAAA4CAQAAADH0atBAAAC6ElEQVR42u1by3LDMAjMZvj/X94eOp06roQQoEcacWpaW4bVLiDq4MHH1XD5mbfPx44dO3bs2LFjx44de2Pbs7nnck9DBx9sDSdefofpfjifKBsCiuLGc7FShoLKQWxvc4MTuYoItHDCiQyZ5IgtPX9+f+Z4+WvSZJBD6yFNNlke9G4DxgR/ns1HtCHFP4I0xZ4mjrbCjsCCbXmJEfIfzyJuSrVBLdWM4rGf9JM2GR8NKZUeFblMXdvirILzem5Ll/8cSFfxlE29Ih6/LGQpl3UBUCBOyKvPBEiZwhdO6QVgaBB10F3yhwMaOu7CNu2VVqxdBUu68xxTBI9CaJw6hypFwkv1/xmqhJiqQ0pVIDCHgMduLX95RPTIbqlGlBPLtLR/EIluHzBk5Uqhqi8EBWJ2hYN06dJ0JY13MAwpv58mHQKhM7v+dRNBdrBbEewoUqiubUyP0hESCjC07yzN1TMEB2WTWQGLro3S/l48mUlAfln5yS84GAshmy0cK6crVjsW1n2RMKRYBKnt3QBbV1xXHQorNEu3hCBlEC5LQ1YPFQ6f7q3TFTIo191XRqylyhX+PXiY2Mii9GhSgeX0BpMP5qZSgpBGhIvG+nxhFJR63JNC2DWLoidW6QYDpnrZChPFq2lagcrJjOrmwQG/gziSLnu/k7Z/wvHCs/q0gJUmajigv6C2hhnRKSu7N43KoQNNGNgoPt6hj2tKhY4ds9Z2+6AC7u25Nz4YpKVOUK8NBlJ2DJ0Mh+FwzGpOz3mby7NSgYpS2O88Z+FMDlQaGjo2bBw/WYJVXGm8PX1FGH5ezmyssHcdP1P71GgI1lTAW7nhy7GY28CJ1aD2lx5UnM/sQ3qGghsydUQ+9kFp6Vo4+4sULJyJYGjOMOhYkQNmmleS5rx/ZzElnUz0S5KkSpW5q3LzovdmJemRqJxwxjEyS+YDTBbyaO/iNhlUGq+a+62njew5MEzuHPg7grpC/G8OKlxc/Rj7AgYWFqgRz7i4AAAAAElFTkSuQmCC';
     if(details)details.innerHTML=buildPremiumCertificate(cert,{photo,signature,qr,verifyUrl,founderSignature})+
       '<div class="row" style="margin-top:12px"><button class="btn purple" type="button" id="frDownloadPartnerCertificate">Download / Save PDF</button><a class="btn light" href="'+esc(verifyUrl)+'" target="_blank" rel="noopener">Verify Certificate</a></div>';
     await attachCertificateMediaRepair(details,profile,cert,role,client,{photo:!!photo,signature:!!signature});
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
     {name:'Driver Partner',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="16" cy="16" r="2.5" fill="currentColor"/><path d="M16 18.5v7M13 14l-6-4M19 14l6-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',keys:['driver','ride']},
     {name:'Delivery Partner',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 9 16 3l12 6v14l-12 6L4 23Z M4 9l12 6 12-6M16 15v14M10 6l12 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',keys:['delivery','goods','parcel']},
     {name:'Service Partner',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 13 7 5h18l3 8M3 13h26M6 13v14h20V13M12 27V18h8v9" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><path d="M4 13c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0" fill="none" stroke="currentColor" stroke-width="2"/></svg>',keys:['service','merchant','shop']},
     {name:'Vidyalaya',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m2 11 14-7 14 7-14 7Z M8 14v8c5 4 11 4 16 0v-8M29 12v10" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><circle cx="29" cy="24" r="2" fill="currentColor"/></svg>',keys:['vidyalaya','education','teacher']},
     {name:'TASKO',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m6 4 6 6-3 3-6-6M20 18l8 8-3 3-8-8M8 24 24 8M20 5l7-2 2 2-2 7-5 1-4-4Z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',keys:['tasko','task','home service']},
     {name:'Cycle Delivery',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="7" cy="23" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="25" cy="23" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m7 23 6-11 6 11H7l5-8h9l4 8M16 8h4M13 8h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',keys:['cycle','eco delivery']},
     {name:'Home Services',icon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m3 15 13-11 13 11M7 13v15h18V13M13 28v-9h6v9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',keys:['home service','home_services','home_service','household']}
   ];
   const tiles=services.map(x=>{const active=x.keys.some(k=>selected.includes(k));return '<div class="fr-service-tile '+(active?'active':'')+'"><span class="fr-service-check">'+(active?'✓':'')+'</span><span class="fr-service-icon">'+x.icon+'</span><b>'+x.name+'</b></div>';}).join('');
   const logo=new URL('./friendride-logo.svg?v=4',location.href).href;
   const photo=assets.photo?'<img class="fr-partner-photo" src="'+esc(assets.photo)+'" alt="Partner photograph">':'<div class="fr-partner-photo fr-photo-placeholder">Partner Photo</div>';
   const partnerSig=assets.signature?'<img class="fr-partner-signature" src="'+esc(assets.signature)+'" alt="Partner handwritten signature">':'<div class="fr-partner-sign-line"></div>';
   const founder=assets.founderSignature;
   return '<style>'+
    '.fr-cert-poster{box-sizing:border-box;width:100%;max-width:1040px;margin:14px auto;padding:18px;background:#fff;color:#101b3a;border:8px double #d5a32b;outline:2px solid #09295b;outline-offset:-15px;box-shadow:0 8px 25px #10264a22;font-family:Arial,sans-serif;position:relative;overflow:hidden}.fr-cert-poster:before{content:\'FRIENDRIDE TECHNOLOGIES PRIVATE LTD\';position:absolute;left:3%;right:3%;top:42%;text-align:center;font-size:clamp(24px,5vw,62px);font-weight:1000;font-style:italic;letter-spacing:2px;color:rgba(10,44,104,.25);opacity:1;transform:rotate(-4deg);pointer-events:none;white-space:nowrap}.fr-cert-poster:after{content:\'\';position:absolute;inset:5px;border:1px solid #e7bd58;pointer-events:none}.fr-cert-poster>*{position:relative;z-index:1}'+
    '.fr-cert-head{display:grid;grid-template-columns:112px 1fr 112px;gap:10px;align-items:center;text-align:center;border-bottom:2px solid #e5bd54;padding:7px 4px 12px}.fr-cert-logo{width:100%;max-height:78px;object-fit:contain}.fr-cert-company{font-size:clamp(17px,3vw,28px);font-weight:1000;color:#064a9c;line-height:1.05}.fr-cert-company small{display:block;color:#0b1d40;font-size:.66em;margin-top:4px}.fr-cert-cin{display:inline-flex;justify-content:center;gap:5px;align-items:center;border:2px solid #172b55;border-radius:22px;padding:3px 12px;font-size:clamp(10px,1.6vw,17px);font-weight:900;color:#101b3a;margin-top:5px;white-space:nowrap}.fr-cert-cin span{color:#d21b27}.fr-authorized-badge{border:3px double #0b2c60;border-radius:50%;width:112px;height:102px;margin:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#a31924;font-weight:1000;font-size:14px;line-height:1.05;position:relative;box-shadow:inset 0 0 0 4px #f5e7bd}.fr-authorized-badge:before,.fr-authorized-badge:after{content:\'❧\';position:absolute;top:5px;color:#0b2c60;font-size:30px}.fr-authorized-badge:before{left:-12px;transform:rotate(-35deg)}.fr-authorized-badge:after{right:-12px;transform:scaleX(-1) rotate(-35deg)}.fr-authorized-badge span{color:#c18b1b;letter-spacing:3px;margin-top:5px}'+
    '.fr-cert-ribbon{margin:14px auto 12px;text-align:center;background:linear-gradient(180deg,#e21c28,#b90919);color:#fff;font-size:clamp(17px,2.8vw,26px);font-weight:1000;padding:11px 18px;border:4px double #f2c95f;text-shadow:0 1px 1px #69000a;clip-path:polygon(0 0,100% 0,96% 50%,100% 100%,0 100%,4% 50%);box-shadow:0 3px 0 #9d761e}.fr-cert-meta{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;font-weight:800;margin:8px 6px 12px}.fr-cert-meta b{color:#b21b22}'+
    '.fr-cert-main{display:grid;grid-template-columns:132px minmax(0,1fr) 132px;gap:12px;align-items:center;text-align:center;padding:3px 4px 10px}.fr-partner-photo{width:120px;height:148px;object-fit:cover;border:3px solid #d7dce5;border-radius:15px;padding:3px;background:#fff}.fr-photo-placeholder{display:grid;place-items:center;color:#6b7280;font-size:11px}.fr-cert-main .intro{font-family:Georgia,serif;font-style:italic;font-size:17px}.fr-partner-name{font-size:clamp(19px,3.2vw,29px);font-weight:1000;color:#101f58;line-height:1.1;margin:8px 0 5px}.fr-partner-line{font-size:12px;font-weight:700;line-height:1.6}.fr-partner-line strong{color:#b21b22}.fr-authorized-title{font-family:Georgia,serif;font-weight:1000;color:#c91e20;font-size:clamp(29px,5.2vw,48px);line-height:1;margin:8px 0 5px}.fr-cert-qr{width:116px;height:116px;object-fit:contain;border:2px solid #d5a32b;border-radius:9px;padding:3px}.fr-cert-qr-label{font-size:10px;font-weight:800;margin-top:3px}'+
    '.fr-cert-service-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:2px solid #d9aa36;border-radius:15px;margin:11px 2px 14px;padding:8px 3px;background:linear-gradient(180deg,#fffefa,#fff8e7);box-shadow:inset 0 0 0 2px #fff}.fr-service-tile{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-right:1px solid #8b9ab3;padding:3px 2px;text-align:center;font-size:10px;color:#182746}.fr-service-tile:last-child{border-right:0}.fr-service-icon{font-size:22px;font-weight:900;line-height:1.2;width:30px;height:30px;display:grid;place-items:center}.fr-service-icon svg{width:29px;height:29px;display:block}.fr-service-check{width:19px;height:19px;border:2px solid #f0a13a;border-radius:4px;color:transparent;font-size:17px;font-weight:1000;line-height:15px;background:#fff}.fr-service-tile.active .fr-service-check{background:#fff;border:2px solid #16a34a;color:#16a34a;box-shadow:inset 0 0 0 1px #16a34a}.fr-service-tile.active b{color:#a31320}'+
    '.fr-terms-title{background:#c91420;color:#fff;text-align:center;font-size:14px;font-weight:1000;padding:6px 10px;margin:7px auto -2px;width:74%;border:2px solid #e7b847}.fr-terms{border:2px solid #d9aa36;border-radius:14px;padding:13px 12px 9px;display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:11px;line-height:1.5}.fr-terms-col+.fr-terms-col{border-left:1px solid #aab4c3;padding-left:12px}.fr-terms p{margin:2px 0}.fr-terms i{font-style:normal;color:#159a43;font-weight:1000;font-size:14px;margin-right:6px}'+
    '.fr-cert-validity{text-align:center;font-size:12px;font-weight:700;margin:10px 0 5px}.fr-cert-validity b{display:block;color:#c51c25;font-size:15px;margin-top:3px}.fr-cert-signatures{display:grid;grid-template-columns:1fr 100px 1fr;gap:10px;align-items:end;margin:8px 5px 10px;text-align:center}.fr-sign-block{font-size:10px;font-weight:800}.fr-partner-signature{display:block;max-width:145px;max-height:48px;object-fit:contain;margin:0 auto 3px}.fr-partner-sign-line{width:80%;height:34px;border-bottom:1px solid #172b4e;margin:auto auto 4px}.fr-founder-signature{display:block;width:150px;max-width:100%;height:50px;object-fit:contain;margin:0 auto -2px}.fr-company-seal{width:96px;height:96px;border:5px double #bf2228;border-radius:50%;display:grid;place-items:center;color:#bf2228;font-size:9px;font-weight:1000;line-height:1.15;margin:auto;outline:2px solid #e9c45e;outline-offset:3px;box-shadow:inset 0 0 0 4px #f9e6e6;text-align:center;transform:rotate(-8deg);opacity:.25}.fr-company-seal:before{content:\'★ ★ ★\';font-size:10px;letter-spacing:2px}.fr-company-seal:after{content:\'PRIVATE LIMITED\';font-size:8px;letter-spacing:1px}.fr-company-seal strong{font-size:25px;display:block}.fr-sign-name{font-size:12px;color:#112d63;font-weight:1000}.fr-cert-footer{background:linear-gradient(180deg,#123c7d,#061d49);color:#fff;border:2px solid #d8ae4b;border-radius:22px;padding:11px 8px;display:grid;grid-template-columns:1fr 1.25fr 1fr;align-items:center;gap:5px;flex-wrap:nowrap;text-align:center;font-size:clamp(9px,1.25vw,14px);font-weight:800;margin-top:12px;box-shadow:0 3px 0 #d4a23c}.fr-cert-footer span{padding:0 7px;border-right:1px solid #d5e0f4;white-space:nowrap}.fr-cert-footer span:last-child{border-right:0}.fr-cert-footer span{overflow-wrap:anywhere}.fr-cert-smallprint{text-align:center;color:#43536b;font-size:9px;margin:6px 0 0}'+
    '@media(max-width:520px){.fr-cert-poster{padding:9px;border-width:5px}.fr-cert-head{grid-template-columns:68px 1fr 70px;gap:4px}.fr-cert-logo{max-height:58px}.fr-authorized-badge{width:68px;height:65px;font-size:9px}.fr-cert-main{grid-template-columns:72px minmax(0,1fr) 72px;gap:4px}.fr-partner-photo{width:68px;height:88px}.fr-cert-qr{width:68px;height:68px}.fr-cert-main .intro{font-size:13px}.fr-partner-line{font-size:10px}.fr-cert-service-grid{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:7px}.fr-cert-footer{grid-template-columns:1fr 1.25fr 1fr;flex-wrap:nowrap;font-size:8px}.fr-cert-footer span{border-right:0;padding:0 2px;white-space:normal}.fr-service-tile:nth-child(3){border-right:0}.fr-service-tile:nth-child(n+4){border-top:1px solid #d0d5df;padding-top:7px}.fr-service-tile:nth-child(6){border-right:0}.fr-terms{font-size:9px;gap:6px;padding:8px}.fr-terms-title{font-size:11px;width:90%}.fr-cert-signatures{grid-template-columns:1fr 60px 1fr;gap:4px}.fr-company-seal{width:55px;height:55px;font-size:7px}.fr-company-seal strong{font-size:18px}.fr-founder-signature{height:36px}.fr-sign-name{font-size:9px}.fr-cert-footer{font-size:8px}}'+
    '</style><section class="fr-cert-poster"><header class="fr-cert-head"><img class="fr-cert-logo" src="'+esc(logo)+'" alt="FRIEND RIDE logo"><div><div class="fr-cert-company">FRIENDRIDE<small>TECHNOLOGIES PRIVATE LTD</small></div><div class="fr-cert-cin"><span>CIN:</span> U63122AP2026OPC129662</div></div><div class="fr-authorized-badge">AUTHORIZED<br>PARTNER<span>★ ★ ★</span></div></header>'+
    '<div class="fr-cert-ribbon">PARTNER AGREEMENT &amp; CERTIFICATE (MOU)</div><div class="fr-cert-meta"><span>Certificate No: <b>'+esc(cert.certificate_number)+'</b></span><span>Date of Issue: <b>'+esc(new Date(cert.issued_at).toLocaleDateString("en-IN"))+'</b></span></div>'+
    '<div class="fr-cert-main"><div>'+photo+'</div><div><div class="intro">This is to Certify that</div><div class="fr-partner-name">'+esc(cert.partner_name)+'</div><div class="fr-partner-line">Partner ID: <strong>'+esc(cert.partner_id)+'</strong> &nbsp; | &nbsp; Mobile: '+esc(cert.partner_phone||"—")+'</div><div class="intro" style="margin-top:7px">has been onboarded and accepted as an</div><div class="fr-authorized-title">AUTHORIZED PARTNER</div><div style="font-weight:800;font-size:12px">with FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div><div style="font-size:11px;font-style:italic;margin-top:4px">under a Memorandum of Understanding (MOU) to provide services</div></div><div style="text-align:center"><img class="fr-cert-qr" src="'+esc(assets.qr)+'" alt="QR Code"><div class="fr-cert-qr-label">Scan &amp; Verify<br>Certificate</div></div></div>'+
    '<div class="fr-cert-service-grid">'+tiles+'</div><div class="fr-terms-title">KEY TERMS OF MOU (PARTNER POLICIES)</div><div class="fr-terms"><div class="fr-terms-col"><p><i>✔</i> Operate on the Friendride.in platform as a registered partner.</p><p><i>✔</i> Follow platform guidelines, safety and service quality standards.</p><p><i>✔</i> Maintain valid documents and business proofs.</p><p><i>✔</i> Ensure timely, safe and customer-friendly service delivery.</p></div><div class="fr-terms-col"><p><i>✔</i> Comply with applicable laws, GST and local regulations.</p><p><i>✔</i> Adhere to pricing, commission and settlement policies.</p><p><i>✔</i> Maintain professional conduct with customers and platform.</p><p><i>✔</i> Partnership is non-exclusive and subject to company policy.</p></div></div>'+
    '<div class="fr-cert-validity">This MOU is valid from '+esc(new Date(cert.issued_at).toLocaleDateString("en-IN"))+' and remains in force as per the terms &amp; policies of<b>FRIENDRIDE TECHNOLOGIES PRIVATE LTD.</b></div>'+
    '<div class="fr-cert-signatures"><div class="fr-sign-block">'+partnerSig+'Partner Signature<br>(Accepted &amp; Agreed)</div><div class="fr-company-seal"><div>FRIEND RIDE<strong>R</strong>TECHNOLOGIES PVT LTD</div></div><div class="fr-sign-block"><img class="fr-founder-signature" src="'+founder+'" alt="Authorized signatory signature"><div class="fr-sign-name">Ginni Prasanth Reddy</div>Authorized Signatory<br>For FRIENDRIDE TECHNOLOGIES PRIVATE LTD</div></div>'+
    '<footer class="fr-cert-footer"><span>☎ 022 6964 7121</span><span>✉ noreply@friendride.in</span><span>◎ www.friendride.in</span></footer><div class="fr-cert-smallprint">Certificate is valid only while online verification status is ACTIVE · '+esc(cert.certificate_number)+'</div></section>';
 }

 function printCertificate(cert,assets,targetWindow){
   const w=targetWindow||window.open('','_blank','width=1200,height=850');
   if(!w){alert('Allow pop-ups to download the certificate as PDF.');return;}
   const markup=buildPremiumCertificate(cert,assets);
   w.document.open();
   w.document.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(cert.certificate_number)+'</title><style>'+
    '@page{size:A4 landscape;margin:5mm}'+
    'html,body{margin:0!important;padding:0!important;background:#fff!important;font-family:Arial,sans-serif!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}'+
    'body{width:287mm!important;height:200mm!important;min-height:200mm!important;max-height:200mm!important;overflow:hidden!important}'+
    '.fr-cert-poster{box-sizing:border-box!important;width:318.8889mm!important;height:222.2222mm!important;min-height:222.2222mm!important;max-height:222.2222mm!important;max-width:none!important;margin:0!important;padding:5mm!important;zoom:.9;overflow:hidden!important;box-shadow:none!important;break-inside:avoid!important;page-break-inside:avoid!important}'+
    '.fr-cert-head{grid-template-columns:112px 1fr 112px!important}.fr-cert-main{grid-template-columns:112px minmax(0,1fr) 112px!important}'+
    '.fr-cert-service-grid{grid-template-columns:repeat(7,minmax(0,1fr))!important;margin:5px 2px!important;padding:4px 3px!important}'+
    '.fr-service-tile:nth-child(n){border-top:0!important}.fr-service-tile:nth-child(3){border-right:1px solid #8b9ab3!important}.fr-service-tile:last-child{border-right:0!important}'+
    '.fr-terms{grid-template-columns:1fr 1fr!important;padding:6px!important;gap:7px!important}.fr-terms-title{margin-top:3px!important;padding:4px!important}'+
    '.fr-cert-signatures{grid-template-columns:1fr 100px 1fr!important;margin:4px!important}.fr-cert-footer{flex-wrap:nowrap!important;font-size:9px!important;margin-top:4px!important;padding:7px!important}.fr-cert-validity{margin:4px 0!important}'+
    'img{break-inside:avoid!important}button{display:none!important}'+
    '</style></head><body>'+markup+'<script>'+
    'window.addEventListener("load",async()=>{const imgs=[...document.images];await Promise.all(imgs.map(img=>img.decode?img.decode().catch(()=>{}):new Promise(resolve=>{if(img.complete)return resolve();img.onload=img.onerror=resolve;})));if(document.fonts?.ready)await document.fonts.ready;setTimeout(()=>window.print(),250);});'+
    '<\\/script></body></html>');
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
   attachRegistrationSignaturePad();
   const registrationObserver=new MutationObserver(()=>attachRegistrationSignaturePad());
   if(document.body)registrationObserver.observe(document.body,{childList:true,subtree:true});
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
     const wrapped=async function(user){const result=await originalAccept.apply(this,arguments);for(const delay of [0,250,900]){if(delay)await new Promise(resolve=>setTimeout(resolve,delay));const role=String(profileNow().role||roleNow()||(document.getElementById('driverDashboard')?.classList.contains('active')?'driver':document.getElementById('partnerDashboard')?.classList.contains('active')?'partner':'' )).toLowerCase();if(['driver','partner'].includes(role)&&userNow()?.id){await refreshCertificate({role});if($('frPartnerCertificateCard'))break;}}return result;};
     wrapped.__frCertWrapped=true;window.acceptSession=wrapped;
   }
   const originalShow=window.showPage;
   if(typeof originalShow==='function'&&!originalShow.__frCertWrapped){
     const wrapped=function(id){const result=originalShow.apply(this,arguments);if(id==='partnerDashboard'||id==='driverDashboard'){const role=id==='driverDashboard'?'driver':'partner';if(!profileNow().role)window.selectedRole=role;refreshCertificate({role});}else if(userNow()?.id){const role=String(profileNow().role||roleNow()||'').toLowerCase();if(['partner','driver'].includes(role))refreshCertificate({role});}if(id==='partnerApprovals')decorateAdminQueue();return result;};
     wrapped.__frCertWrapped=true;window.showPage=wrapped;
   }
   const originalLoad=window.loadPartnerApprovals;
   if(typeof originalLoad==='function'&&!originalLoad.__frCertWrapped){
     const wrapped=async function(){const result=await originalLoad.apply(this,arguments);await decorateAdminQueue();return result;};
     wrapped.__frCertWrapped=true;window.loadPartnerApprovals=wrapped;
   }
   toggleMouFields(window.selectedRole||'customer');
   if(!window.__frCertificateDashboardObserver){
     window.__frCertificateDashboardObserver=new MutationObserver(()=>{
       if(userNow()?.id){const role=String(profileNow().role||roleNow()||'').toLowerCase();if(['partner','driver'].includes(role)&&!$('frPartnerCertificateCard'))refreshCertificate({role});}
     });
     window.__frCertificateDashboardObserver.observe(document.body,{childList:true,subtree:true});
   }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 window.frRefreshPartnerCertificate=refreshCertificate;
})();
