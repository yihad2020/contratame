import { supabase } from '@/lib/supabase';
import { currentLegalVersions } from '@/modules/legal/legal-config';

export { currentLegalVersions };

export type LegalDocumentStatus = { current_version: string | null; accepted_version: string | null; accepted: boolean };
export type LegalAcceptanceStatus = { terms: LegalDocumentStatus; privacy: LegalDocumentStatus };

function normalizeDocument(value: unknown): LegalDocumentStatus {
  const row = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    current_version: typeof row.current_version === 'string' ? row.current_version : null,
    accepted_version: typeof row.accepted_version === 'string' ? row.accepted_version : null,
    accepted: row.accepted === true,
  };
}

export function normalizeLegalStatus(value: unknown): LegalAcceptanceStatus {
  const row = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return { terms: normalizeDocument(row.terms), privacy: normalizeDocument(row.privacy) };
}

/** True when the app's documents differ from the server's current versions (app update needed or re-acceptance). */
export function needsLegalAcceptance(status: LegalAcceptanceStatus) {
  return !status.terms.accepted || !status.privacy.accepted;
}

export async function getMyLegalAcceptanceStatus() {
  const { data, error } = await supabase.rpc('get_my_legal_acceptance_status');
  if (error) throw error;
  return normalizeLegalStatus(data);
}

export async function acceptCurrentLegalDocuments() {
  const versions = currentLegalVersions();
  const { data, error } = await supabase.rpc('accept_current_legal_documents', {
    p_terms_version: versions.termsVersion,
    p_privacy_version: versions.privacyVersion,
  });
  if (error) throw error;
  return normalizeLegalStatus(data);
}
