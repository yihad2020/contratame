import { getOwnWorkerProfile, parseWorkerLocationPoint } from '@/modules/worker/worker-service';
import { WorkerUserError } from '@/modules/worker/worker-errors';

const mockGetUser = jest.fn();
const mockMaybeSingle = jest.fn();
const mockEq = jest.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn(() => ({ eq: mockEq }));
const mockFrom = jest.fn(() => ({ select: mockSelect }));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: () => (mockGetUser as jest.Mock)() },
    from: (table: string) => (mockFrom as jest.Mock)(table),
  },
}));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));

const USER_ID = '10000000-0000-4000-8000-000000000001';
const WORKER = {
  id: '20000000-0000-4000-8000-000000000001',
  profile_id: USER_ID,
  bio: null,
  years_experience: null,
  approval_status: 'draft',
  created_at: '2026-11-16T10:00:00.000Z',
  updated_at: '2026-11-16T10:00:00.000Z',
} as const;

describe('getOwnWorkerProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it('returns null when the authenticated user has no worker profile', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(getOwnWorkerProfile()).resolves.toBeNull();
    expect(mockFrom).toHaveBeenCalledWith('worker_profiles');
    expect(mockEq).toHaveBeenCalledWith('profile_id', USER_ID);
    expect(mockMaybeSingle).toHaveBeenCalledTimes(1);
  });

  it('loads only the worker profile owned by the authenticated user', async () => {
    mockMaybeSingle.mockResolvedValue({ data: WORKER, error: null });

    await expect(getOwnWorkerProfile()).resolves.toEqual(WORKER);
    expect(mockEq).toHaveBeenCalledWith('profile_id', USER_ID);
  });

  it('does not query worker profiles when the authenticated user is missing', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(getOwnWorkerProfile()).rejects.toBeInstanceOf(WorkerUserError);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('preserves backend errors for safe UI mapping', async () => {
    const backendError = { code: '42501', message: 'permission denied' };
    mockMaybeSingle.mockResolvedValue({ data: null, error: backendError });

    await expect(getOwnWorkerProfile()).rejects.toBe(backendError);
  });
});

describe('parseWorkerLocationPoint', () => {
  const expected = { latitude: -17.7833, longitude: -63.1821 };

  it.each([
    ['GeoJSON', { type: 'Point', coordinates: [-63.1821, -17.7833] }],
    ['serialized GeoJSON', '{"type":"Point","coordinates":[-63.1821,-17.7833]}'],
    ['WKT', 'POINT(-63.1821 -17.7833)'],
    ['EWKT', 'SRID=4326;POINT(-63.1821 -17.7833)'],
  ])('normalizes a %s PostGIS point', (_label, value) => {
    expect(parseWorkerLocationPoint(value)).toEqual(expected);
  });

  it('normalizes the EWKB representation returned by PostgREST', () => {
    const bytes = new Uint8Array(25);
    const view = new DataView(bytes.buffer);
    bytes[0] = 1;
    view.setUint32(1, 0x20000001, true);
    view.setUint32(5, 4326, true);
    view.setFloat64(9, -63.1821, true);
    view.setFloat64(17, -17.7833, true);
    const ewkb = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

    expect(parseWorkerLocationPoint(ewkb)).toEqual(expected);
  });

  it.each([
    null,
    '',
    'POINT(181 -17.78)',
    'POINT(-63.18 -91)',
    { type: 'Point', coordinates: ['-63.18', -17.78] },
  ])('rejects an invalid PostGIS point %#', (value) => {
    expect(parseWorkerLocationPoint(value)).toBeNull();
  });
});
