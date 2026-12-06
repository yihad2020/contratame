/**
 * IMP-030 / RF-168. Single source of legal and business values.
 *
 * Every `null` is a value the business owner has NOT provided yet. They are
 * intentionally unset: the app renders "Pendiente de definir" and keeps the
 * documents marked as drafts. Do not invent values here; fill them only with
 * information confirmed by the owner and reviewed by legal counsel.
 */
export type LegalConfig = {
  productName: string;
  legalName: string | null;
  nit: string | null;
  address: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  minimumAge: number | null;
  retention: {
    accountDataAfterClosure: string | null;
    chatMessages: string | null;
    supportTickets: string | null;
    reviews: string | null;
    locationData: string | null;
  };
  terms: { version: string; effectiveDate: string | null; isDraft: boolean };
  privacy: { version: string; effectiveDate: string | null; isDraft: boolean };
};

export const legalConfig: LegalConfig = {
  productName: 'Contrátame!',
  legalName: null,
  nit: null,
  address: null,
  supportEmail: null,
  supportPhone: null,
  minimumAge: null,
  retention: {
    accountDataAfterClosure: null,
    chatMessages: null,
    supportTickets: null,
    reviews: null,
    locationData: null,
  },
  // Versions are recorded server-side when a user accepts them (IMP-032, phase 7 consent).
  terms: { version: '2026-11-21-borrador', effectiveDate: null, isDraft: true },
  privacy: { version: '2026-11-21-borrador', effectiveDate: null, isDraft: true },
};

export const PENDING_VALUE_LABEL = 'Pendiente de definir';

export function legalValue(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? PENDING_VALUE_LABEL : String(value);
}

/** Keys still missing; reported as blockers and shown in the internal docs. */
export function missingLegalValues(config: LegalConfig = legalConfig): string[] {
  const missing: string[] = [];
  const check = (key: string, value: unknown) => { if (value === null || value === undefined || value === '') missing.push(key); };
  check('legalName', config.legalName);
  check('nit', config.nit);
  check('address', config.address);
  check('supportEmail', config.supportEmail);
  check('supportPhone', config.supportPhone);
  check('minimumAge', config.minimumAge);
  for (const [key, value] of Object.entries(config.retention)) check(`retention.${key}`, value);
  check('terms.effectiveDate', config.terms.effectiveDate);
  check('privacy.effectiveDate', config.privacy.effectiveDate);
  return missing;
}

export function documentStatusLabel(document: { version: string; effectiveDate: string | null; isDraft: boolean }) {
  const status = document.isDraft ? 'Borrador pendiente de revisión legal' : 'Vigente';
  return `${status} · Versión ${document.version} · Vigencia: ${legalValue(document.effectiveDate)}`;
}

/** Versions sent at sign-up and in-app acceptance; must match public.legal_document_versions (IMP-032). */
export function currentLegalVersions() {
  return { termsVersion: legalConfig.terms.version, privacyVersion: legalConfig.privacy.version };
}
