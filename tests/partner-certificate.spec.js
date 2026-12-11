import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { parse } from 'acorn';

test('Partner MOU and certificate module are wired into Main', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const cert = fs.readFileSync('friendride-certificates.js', 'utf8');
  const verify = fs.readFileSync('verify-partner.html', 'utf8');

  expect(html).toMatch(/<script src="\.\/friendride-certificates\.js(?:\?[^\"]*)?"><\/script>/);
  expect(html).toContain('id="frMouRegistrationFields"');
  expect(html).toContain('id="regPartnerSignature"');
  expect(html).toContain('id="frMouAccepted"');
  expect(html).toContain("partner_mou_accepted_at");
  expect(html).toContain("fr-partner-signatures");

  expect(() => parse(cert, { ecmaVersion: 'latest', sourceType: 'script' })).not.toThrow();
  expect(cert).toContain("fr_partner_certificates");
  expect(cert).toContain("Certificate rows are admin-issued/read-only under RLS");
  expect(cert).not.toMatch(/from\('fr_partner_certificates'\)\.update\(/);
  expect(cert).toContain("createSignedUrl");
  expect(cert).toContain("verify-partner.html?token=");
  expect(cert).toContain("window.print()");
  expect(cert).toContain("frAdminPartnerMouAudit");
  expect(cert).toContain("frExistingMouSubmit");
  expect(cert).toContain("frPartnerCertificateCard");
  expect(cert).toContain("frExistingMouSubmit");
  expect(cert).toContain("certificateWindow");

  expect(verify).toContain("fr_verify_partner_certificate");
  expect(verify).toContain("CERTIFICATE NOT FOUND");
});

// Premium certificate design regression assertions
 test('premium MOU certificate contains gold/navy poster and signature/footer assets', async ({ page }) => { const source = await page.request.get('/friendride-certificates.js').then(r => r.text()); expect(source).toContain('PARTNER AGREEMENT &amp; CERTIFICATE (MOU)'); expect(source).toContain('fr-cert-service-grid'); expect(source).toContain('fr-founder-signature'); expect(source).toContain('noreply@friendride.in'); expect(source).toContain('friendride-logo.svg'); expect(source).toContain('fr-cert-qr'); expect(source).toContain('@page{size:A4 landscape;margin:5mm}'); expect(source).toContain('img.decode'); expect(source).toContain('1. Profile Photo Image (required)'); expect(source).toContain('1. Profile Photo Image (required)'); expect(source).toContain('2. Handwritten Signature Image (required)'); expect(source).toContain('Please select the Profile Photo Image in the first field'); expect(source).toContain('Please select the Signature Image in the second field'); expect(source).toContain('2. Handwritten Signature Image (required)'); });
