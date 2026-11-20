import { acceptCurrentLegalDocuments, currentLegalVersions, getMyLegalAcceptanceStatus, needsLegalAcceptance, normalizeLegalStatus } from '@/modules/legal/legal-service';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

const accepted = { current_version: '2026-11-21-borrador', accepted_version: '2026-11-21-borrador', accepted: true };

beforeEach(() => jest.clearAllMocks());

describe('IMP-032 legal acceptance service', () => {
  test('sends the versions declared in legal-config', async () => {
    mockRpc.mockResolvedValue({ data: { terms: accepted, privacy: accepted }, error: null });
    const status = await acceptCurrentLegalDocuments();
    expect(mockRpc).toHaveBeenCalledWith('accept_current_legal_documents', { p_terms_version: '2026-11-21-borrador', p_privacy_version: '2026-11-21-borrador' });
    expect(needsLegalAcceptance(status)).toBe(false);
    expect(currentLegalVersions()).toEqual({ termsVersion: '2026-11-21-borrador', privacyVersion: '2026-11-21-borrador' });
  });

  test('normalizes malformed payloads to "not accepted"', async () => {
    expect(needsLegalAcceptance(normalizeLegalStatus(null))).toBe(true);
    mockRpc.mockResolvedValue({ data: { terms: accepted, privacy: { accepted: 'yes' } }, error: null });
    expect(needsLegalAcceptance(await getMyLegalAcceptanceStatus())).toBe(true);
  });

  test('propagates RPC errors', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'legal document version is not current' } });
    await expect(acceptCurrentLegalDocuments()).rejects.toMatchObject({ code: '22023' });
  });
});
