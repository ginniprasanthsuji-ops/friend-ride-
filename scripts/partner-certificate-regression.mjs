import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cert = fs.readFileSync(new URL('../friendride-certificates.js', import.meta.url), 'utf8');
const verify = fs.readFileSync(new URL('../verify-partner.html', import.meta.url), 'utf8');

assert.match(html, /<script src="\.\/friendride-certificates\.js(?:\?[^\"]*)?"><\/script>/, 'Main app must load the certificate module (optional cache-busting query is allowed)');
assert.match(html, /id="frMouRegistrationFields"/, 'MOU registration fields must exist');
assert.match(html, /id="regPartnerSignature"/, 'Handwritten signature upload must exist');
assert.match(html, /id="frMouAccepted"/, 'MOU acceptance checkbox must exist');
assert.match(html, /partner_mou_accepted_at/, 'Registration must persist MOU acceptance');
assert.match(html, /fr-partner-signatures/, 'Signature must upload to the private signature bucket');
assert.match(html, /id="frHomeSubscriptionTabs"/, 'Homepage must show the four subscription shortcuts');
for (const role of ['Partner','Driver','Technician','Non-Technician']) {
 assert.match(html, new RegExp('data-home-subscription-role="'+role+'"'), 'Homepage subscription shortcut missing: '+role);
}
assert.match(html, /function frHomeOpenSubscription\(role,plan\)/, 'Homepage subscription shortcuts must open the existing role selector');


assert.match(cert, /fr_partner_certificates/, 'Partner dashboard must read issued certificates');
assert.match(cert, /No separate MOU or certificate approval is required/, 'Approved accounts must not require a second MOU or certificate approval');
assert.match(cert, /generated automatically from your account approval/, 'Dashboard must explain automatic certificate issuance from account approval');
assert.match(cert, /Certificate rows are admin-issued\/read-only under RLS/, 'Certificate media repair must not update the admin-issued certificate row');
assert.doesNotMatch(cert, /from\('fr_partner_certificates'\)\.update\(/, 'Partner media save must not write to the admin-only certificate table');
assert.match(cert, /createSignedUrl/, 'Private signature and photo assets must use signed URLs');
assert.match(cert, /verify-partner\.html\?token=/, 'Certificate must include online verification');
assert.match(cert, /window\.print\(\)/, 'Certificate must support print-to-PDF');
assert.match(cert, /frAdminPartnerMouAudit/, 'Admin queue must expose MOU audit details');
assert.match(cert, /card\.id='frPartnerCertificateCard'/, 'Partner dashboard must create the certificate card');
assert.match(cert, /id="frPartnerCertificateDetails"/, 'Issued certificate must render in the partner dashboard details container');
assert.match(cert, /if\(details\)details\.innerHTML=buildPremiumCertificate/, 'Issued certificate must render automatically in the partner dashboard');
assert.match(cert, /certificateWindow/, 'MOU submission must open the issued certificate after successful generation');

assert.match(verify, /fr_verify_partner_certificate/, 'Public verification page must call the safe verification RPC');
assert.match(verify, /CERTIFICATE NOT FOUND/, 'Unknown verification tokens must not be treated as valid');

console.log('Partner MOU & certificate static regression: PASS');

assert.match(cert, /PARTNER AGREEMENT &amp; CERTIFICATE \(MOU\)/, 'Certificate must use the premium MOU poster design');
assert.match(cert, /fr-cert-service-grid/, 'Certificate must show selected service icons and tick marks');
assert.match(cert, /fr-founder-signature/, 'Certificate must show authorized signatory signature');
assert.match(cert, /friendride-logo\.svg/, 'Certificate must show official FRIEND RIDE logo');

assert.match(cert, /022 6964 7121/, 'Certificate must retain the fixed official phone footer');
assert.ok(cert.includes('noreply@friendride.in'), 'Certificate must retain the fixed official email footer');
assert.ok(cert.includes('www.friendride.in'), 'Certificate must retain the fixed official website footer');
assert.ok(cert.includes('color:rgba(10,44,104,.25)'), 'Certificate watermark must use 25 percent opacity');
assert.ok(/fr-company-seal\{[^}]*opacity:\.25/.test(cert), 'Company seal must use 25 percent opacity');
assert.ok(cert.includes('profile.partner_signature_path'), 'Certificate must fall back to the signed MOU signature saved on the partner profile');
assert.ok(cert.includes('profile.partner_profile_photo_path'), 'Partner certificate must fall back to the partner profile photo');
assert.ok(cert.includes('profile.driver_profile_photo_path'), 'Driver certificate must fall back to the driver profile photo');
assert.ok(cert.includes('profile.business_name||profile.full_name'), 'Certificate name must use the partner business or profile name');
assert.match(cert, /@page\{size:A4 landscape;margin:5mm\}/, 'PDF must use one A4 landscape page');
assert.match(cert, /height:200mm!important;min-height:200mm!important;max-height:200mm!important;overflow:hidden!important/, 'PDF print canvas must be constrained to one page');
assert.match(cert, /img\.decode/, 'PDF must wait for certificate images before printing');
assert.match(cert, /1\. Profile Photo Image \(required\)/, 'Separate profile photo image must be requested before MOU submission');
assert.match(cert, /Handwritten Signature Image \(upload OR draw\)/, 'Initial MOU must allow signature upload or drawing when no saved signature exists');
assert.match(cert, /const photoReady=!!existingPhotoUrl,signatureReady=!!existingSignatureUrl/, 'Initial MOU must reuse valid saved profile photo and signature URLs');
assert.match(cert, /frExistingMouSignatureCanvas/, 'Initial MOU must provide a touch-enabled signature drawing pad');
assert.match(cert, /1\. Profile Photo Image \(required\)/, 'Certificate flow must ask for a separate required profile photo image');
assert.match(cert, /Handwritten Signature Image \(required\)/, 'Certificate flow must ask for a signature image when no saved signature exists');
assert.match(cert, /Please choose a profile photo\./, 'Missing profile photo must be validated before saving certificate media');
assert.match(cert, /Please upload or draw your handwritten signature\./, 'Missing signature must be validated before saving certificate media');
