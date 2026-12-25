/**
 * IMP-030 / RF-168. Single source of legal and business values.
 *
 * Product policy in force for the initial operation in Santa Cruz de la Sierra.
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
  legalName: 'Contrátame!',
  nit: 'No aplica al alcance actual de intermediación digital',
  address: 'Santa Cruz de la Sierra, Bolivia',
  supportEmail: 'Centro de ayuda de la aplicación',
  supportPhone: 'Atención mediante el Centro de ayuda de la aplicación',
  minimumAge: 18,
  retention: {
    accountDataAfterClosure: 'se conservan con acceso restringido, para seguridad, reclamos e integridad, hasta que pidas su eliminación o anonimización, salvo obligación legal',
    chatMessages: 'se conservan con acceso restringido después de cerrar el servicio relacionado',
    supportTickets: 'se conservan con acceso restringido después de cerrar la consulta',
    reviews: 'visibles mientras estén publicadas; si se retiran, se conservan con acceso restringido para moderación e integridad',
    locationData: 'la ubicación exacta se usa solo para coordinar una reserva y se conserva con acceso restringido después de su cierre',
  },
  // Versions are recorded server-side when a user accepts them (IMP-032, phase 7 consent).
  terms: { version: '2026-12-19', effectiveDate: '2026-12-19', isDraft: false },
  privacy: { version: '2026-12-19', effectiveDate: '2026-12-19', isDraft: false },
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
  return `Vigente · Versión ${document.version} · Vigencia: ${legalValue(document.effectiveDate)}`;
}

/** Versions sent at sign-up and in-app acceptance; must match public.legal_document_versions (IMP-032). */
export function currentLegalVersions() {
  return { termsVersion: legalConfig.terms.version, privacyVersion: legalConfig.privacy.version };
}
