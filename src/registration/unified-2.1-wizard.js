/**
 * Unified FRIEND RIDE 2.1 registration wizard definitions.
 * Additive module: intentionally not wired into index.html yet.
 * Integration must preserve Customer registration, OTP, push notifications,
 * existing Supabase RPCs and storage policies.
 */
export const DRIVER_STEPS = [
  { id: 'personal', title: 'Personal Profile', fields: ['regName','regPhone','regEmail','regAddress','regDriverPhoto','regEmergencyContact'] },
  { id: 'licence', title: 'Driving Licence', fields: ['regLicenseNumber','regDriverLicenseFront','regDriverLicenseBack','regDriverAadhaar','regAadhaarNumber','regExperience','regLicenseCategory','regLicenseExpiry'] },
  { id: 'vehicle', title: 'Vehicle Details', fields: ['regVehicleType','regVehicleNumber','regVehicleCompany','regVehicleModel','regVehicleColour','regDriverVehiclePhoto','regDriverRC','regVehicleInsurance','regVehicleFitness','regVehiclePermit'] },
  { id: 'payment', title: 'Payment Details', fields: ['regDriverUPI','regDriverQR','regDriverReceiverName','regDriverBankDetails'] },
  { id: 'services', title: 'Services & Setup', fields: ['rideVehicle','engageRide','goodsDelivery','parcelDelivery','foodDelivery','serviceAreas','availability'] },
  { id: 'review', title: 'Review & Submit', fields: ['terms','regOtp'] }
];

export const PARTNER_STEPS = [
  { id: 'owner', title: 'Owner Profile', fields: ['regName','regPhone','regEmail','regAddress','regPartnerPhoto'] },
  { id: 'business', title: 'Business Identity', fields: ['regPartnerCategory','regBusinessName','regBusinessContact','regBusinessWhatsApp','regBusinessAddress','regBusinessLatitude','regBusinessLongitude','regBusinessHours','regWeeklyHoliday'] },
  { id: 'photos', title: 'Business Photos', fields: ['shopFrontPhoto','ownerPhoto','insidePhotos','productPhotos'] },
  { id: 'documents', title: 'Documents', fields: ['regBusinessProof','regGSTIN','regFSSAI','regOtherLicence'] },
  { id: 'payment', title: 'Payment Details', fields: ['regUPI','regProviderQR','regReceiverName','regBankDetails'] },
  { id: 'catalogue', title: 'Catalogue & Services', fields: ['catalogueItems','serviceItems','availability','serviceArea','unit','packages','stock'] },
  { id: 'review', title: 'Review & Submit', fields: ['terms','regOtp'] }
];

export const CUSTOMER_FLOW = Object.freeze({ mode: 'existing', protected: true });

export function stepsForRole(role) {
  if (role === 'driver') return DRIVER_STEPS;
  if (role === 'partner') return PARTNER_STEPS;
  if (role === 'customer') return CUSTOMER_FLOW;
  return null;
}

export function wizardProgress(role, stepIndex) {
  const steps = stepsForRole(role);
  if (!Array.isArray(steps) || !steps.length) return 0;
  const current = Math.max(0, Math.min(steps.length - 1, Number(stepIndex) || 0));
  return Math.round(((current + 1) / steps.length) * 100);
}

export const REQUIRED_FIELDS = Object.freeze({
  driver: {
    personal: ['regName','regPhone','regAddress','regDriverPhoto'],
    licence: ['regLicenseNumber','regDriverLicenseFront','regDriverLicenseBack','regAadhaarNumber','regDriverAadhaar','regExperience','regLicenseCategory','regLicenseExpiry'],
    vehicle: ['regVehicleType','regVehicleNumber','regVehicleCompany','regVehicleModel','regDriverRC'],
    payment: [],
    services: [],
    review: ['terms','regOtp']
  },
  partner: {
    owner: ['regName','regPhone','regAddress','regPartnerPhoto'],
    business: ['regPartnerCategory','regBusinessName','regBusinessAddress','regBusinessLatitude','regBusinessLongitude'],
    photos: ['shopFrontPhoto'],
    documents: [],
    payment: [],
    catalogue: ['catalogueItems'],
    review: ['terms','regOtp']
  }
});

export function validateStep(role, stepId, values = {}) {
  const required = REQUIRED_FIELDS[role]?.[stepId] || [];
  const missing = required.filter((id) => {
    const value = values[id];
    if (value === true) return false;
    if (value && typeof value === 'object' && 'length' in value) return value.length === 0;
    return String(value ?? '').trim().length === 0;
  });
  // Conditional payment requirement: a UPI ID or QR image must be provided.
  if (stepId === 'payment' && role === 'driver' && !values.regDriverUPI && !values.regDriverQR) missing.push('regDriverUPI|regDriverQR');
  if (stepId === 'payment' && role === 'partner' && !values.regUPI && !values.regProviderQR) missing.push('regUPI|regProviderQR');
  return { valid: missing.length === 0, missing };
}

export function applicationStatusAfterSubmit(role) {
  return role === 'driver' || role === 'partner' ? 'pending_admin_approval' : 'existing_customer_flow';
}
