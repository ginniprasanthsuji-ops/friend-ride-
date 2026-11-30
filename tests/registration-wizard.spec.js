import { test, expect } from '@playwright/test';
import { stepsForRole, wizardProgress, validateStep, applicationStatusAfterSubmit } from '../src/registration/unified-2.1-wizard.js';

test('Unified 2.1 defines the required Driver six-step and Partner seven-step flows', () => {
  expect(stepsForRole('driver')).toHaveLength(6);
  expect(stepsForRole('partner')).toHaveLength(7);
  expect(stepsForRole('customer')).toEqual({ mode: 'existing', protected: true });
});

test('Wizard progress is bounded and percentage-based', () => {
  expect(wizardProgress('driver', 0)).toBe(17);
  expect(wizardProgress('driver', 5)).toBe(100);
  expect(wizardProgress('partner', 6)).toBe(100);
  expect(wizardProgress('unknown', 0)).toBe(0);
});

test('Required-field validation reports missing driver personal details', () => {
  const result = validateStep('driver', 'personal', { regName: 'Test', regPhone: '9876543210' });
  expect(result.valid).toBe(false);
  expect(result.missing).toContain('regAddress');
  expect(result.missing).toContain('regDriverPhoto');
});

test('Required-field validation passes when supplied', () => {
  const result = validateStep('partner', 'payment', { regUPI: 'shop@upi', regPhonePe: '9876543210' });
  expect(result.valid).toBe(true);
  expect(result.missing).toEqual([]);
});


test('Driver payment requires either UPI ID or QR', () => {
  expect(validateStep('driver', 'payment', {}).valid).toBe(false);
  expect(validateStep('driver', 'payment', { regDriverUPI: 'driver@upi' }).valid).toBe(true);
  expect(validateStep('driver', 'payment', { regDriverQR: ['qr.png'] }).valid).toBe(true);
});

test('Partner payment accepts UPI or QR and submission enters admin review', () => {
  expect(validateStep('partner', 'payment', {}).valid).toBe(false);
  expect(validateStep('partner', 'payment', { regProviderQR: ['qr.png'] }).valid).toBe(true);
  expect(applicationStatusAfterSubmit('partner')).toBe('pending_admin_approval');
  expect(applicationStatusAfterSubmit('driver')).toBe('pending_admin_approval');
});


test('Required-field validator rejects whitespace and empty upload arrays but accepts populated values', () => {
  const invalid = validateStep('driver', 'personal', { regName: '   ', regPhone: '9876543210', regAddress: '', regDriverPhoto: [] });
  expect(invalid.valid).toBe(false);
  expect(invalid.missing).toEqual(['regName','regAddress','regDriverPhoto']);
  const valid = validateStep('driver', 'personal', { regName: 'Test Driver', regPhone: '9876543210', regAddress: 'Town', regDriverPhoto: ['photo.jpg'] });
  expect(valid.valid).toBe(true);
  expect(valid.missing).toEqual([]);
});
