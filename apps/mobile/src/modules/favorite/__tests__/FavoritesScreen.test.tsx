import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { FavoritesScreen } from '@/modules/favorite/screens/FavoritesScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/avatar/use-worker-avatars', () => ({ useWorkerAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/avatar-service', () => ({ getAvatarSignedUrl: jest.fn().mockResolvedValue(null) }));
const mockList = jest.fn();
const mockRemove = jest.fn();
jest.mock('@/modules/favorite/favorite-service', () => ({
  FAVORITE_PAGE_SIZE: 20,
  listMyWorkerFavorites: (...args: unknown[]) => mockList(...args),
  removeWorkerFavorite: (...args: unknown[]) => mockRemove(...args),
}));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

const favorite = (worker_id: string, display_name: string, favorite_created_at: string) => ({
  worker_id, display_name, favorite_created_at, available: true, professional_bio: null, years_experience: 4,
  public_area_label: 'Centro', city: 'Santa Cruz', department: 'Santa Cruz', service_title: 'Grifería', category_name: 'Plomería',
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockList.mockResolvedValue([favorite('ana', 'Ana P.', '2026-12-02'), favorite('luis', 'Luis Q.', '2026-12-01')]);
  mockRpc.mockImplementation(async (name: string) => name === 'list_my_rebook_options'
    ? { data: [{ booking_id: 'b', worker_id: 'ana', service_id: 's', completed_at: '2026-12-01' }], error: null }
    : { data: [{ worker_id: 'ana', is_available_today: true, availability: [], average_rating: 5, review_count: 1, completed_booking_count: 2 }], error: null });
});

describe('IMP-071 FavoritesScreen', () => {
  test('offers re-booking only after a real completed job', async () => {
    const screen = await render(<FavoritesScreen />);
    await waitFor(() => expect(screen.getByText('2 trabajos completados')).toBeTruthy());
    expect(screen.getByText('Disponible hoy')).toBeTruthy();
    expect(screen.queryByText('Mejor valorado')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver a contratar a Ana P.' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(app)/worker/[workerId]/request', params: { workerId: 'ana', rebook: '1', serviceId: 's' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Solicitar servicio a Luis Q.' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/(app)/worker/[workerId]/request', params: { workerId: 'luis' } });
  });

  test('removes at once and restores the card if the server fails', async () => {
    let fail: (cause: unknown) => void = () => undefined;
    mockRemove.mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    const screen = await render(<FavoritesScreen />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar a Ana P. de favoritos' }));
    expect(screen.queryByText('Ana P.')).toBeNull();
    await act(async () => { fail({ message: 'Network request failed' }); });
    expect(screen.getByText('Ana P.')).toBeTruthy();
    expect(screen.getByText(/No pudimos conectar/)).toBeTruthy();
  });
});
