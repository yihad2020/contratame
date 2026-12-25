import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { PublicWorkerProfileScreen } from '@/modules/public-worker/screens/PublicWorkerProfileScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/modules/avatar/use-worker-avatars', () => ({ useWorkerAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/avatar-service', () => ({ getAvatarSignedUrl: jest.fn().mockResolvedValue(null) }));
const mockFavoriteStates = new Map<string, boolean>();
jest.mock('@/modules/favorite/use-worker-favorites', () => ({ useWorkerFavorites: () => ({ states: mockFavoriteStates, toggle: jest.fn() }) }));
const mockOwnWorkerId = jest.fn();
jest.mock('@/modules/worker/own-worker', () => ({ loadOwnWorkerId: () => mockOwnWorkerId() }));
jest.mock('@/modules/worker-summary/use-worker-summaries', () => ({ useWorkerSummaries: () => new Map() }));
const mockLoad = jest.fn();
jest.mock('@/modules/public-worker/public-worker-service', () => ({ loadPublicWorkerProfile: (...args: unknown[]) => mockLoad(...args) }));

const workerId = '41000000-0000-4000-8000-000000000001';
const photo = (index: number, title: string) => ({
  portfolio_item_id: `p${index}`, storage_path: `p${index}`, title, description: null, sort_order: index, signed_url: `https://example.invalid/${index}.jpg`,
});
const load = (portfolio: unknown[]) => ({
  profile: {
    worker_id: workerId, display_name: 'Ana P.', professional_bio: null, years_experience: 4, public_area_label: 'Centro', city: 'Santa Cruz',
    department: 'Santa Cruz', service_radius_m: 10000, services: [], portfolio, is_verified: true,
    availability: [1, 2, 3, 4, 5, 6].map((day_of_week) => ({ day_of_week, start_time: '08:00', end_time: '18:00' })),
  },
  portfolioImageWarning: false, whatsappPhone: null,
  reputation: { worker_id: workerId, average_rating: 4.8, review_count: 3, reviews: [] },
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  mockFavoriteStates.clear();
  mockOwnWorkerId.mockResolvedValue(null);
});

describe('IMP-071 public profile', () => {
  test('hides the gallery without photos and summarizes the week', async () => {
    mockLoad.mockResolvedValue(load([]));
    const screen = await render(<PublicWorkerProfileScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    expect(screen.queryByText('Trabajos realizados')).toBeNull();
    expect(screen.getByText('Lun–Sáb · 08:00–18:00')).toBeTruthy();
    expect(screen.getByText('Mejor valorado')).toBeTruthy();
    expect(screen.queryByText(/trabajos? completado/)).toBeNull();
  });

  test('opens a photo full screen with its caption and closes it', async () => {
    mockLoad.mockResolvedValue(load([photo(1, 'Trabajo realizado'), photo(2, 'Tablero nuevo')]));
    const screen = await render(<PublicWorkerProfileScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Trabajos realizados')).toBeTruthy());
    expect(screen.queryByText('Trabajo realizado')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver foto 2 de 2: Tablero nuevo' }));
    expect(screen.getByText('2 / 2')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar foto' }));
    expect(screen.queryByTestId('portfolio-viewer')).toBeNull();
  });
});

describe('IMP-072 own public profile', () => {
  beforeEach(() => {
    mockFavoriteStates.set(workerId, false);
    mockLoad.mockResolvedValue({ ...load([]), whatsappPhone: '+59170000000' });
  });

  test('explains it is your profile and hides hiring, favorite, report and WhatsApp', async () => {
    mockOwnWorkerId.mockResolvedValue(workerId);
    const screen = await render(<PublicWorkerProfileScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText(/Este es tu perfil público/)).toBeTruthy());
    expect(screen.getByText('Ana P.')).toBeTruthy();
    expect(screen.queryByText('Solicitar servicio')).toBeNull();
    expect(screen.queryByLabelText('Guardar a Ana P. en favoritos')).toBeNull();
    expect(screen.queryByLabelText('Reportar perfil')).toBeNull();
    expect(screen.queryByLabelText(/WhatsApp/)).toBeNull();
  });

  test.each([null, '41000000-0000-4000-8000-000000000099'])('keeps every action on somebody else’s profile (own worker %s)', async (own) => {
    mockOwnWorkerId.mockResolvedValue(own);
    const screen = await render(<PublicWorkerProfileScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Solicitar servicio')).toBeTruthy());
    expect(screen.queryByText(/Este es tu perfil público/)).toBeNull();
    expect(screen.getByLabelText('Guardar a Ana P. en favoritos')).toBeTruthy();
    expect(screen.getByLabelText('Reportar perfil')).toBeTruthy();
    expect(screen.getByLabelText(/WhatsApp/)).toBeTruthy();
  });
});
