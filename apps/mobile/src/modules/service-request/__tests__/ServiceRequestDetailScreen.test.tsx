import { act, render, waitFor } from '@testing-library/react-native';

import { ServiceRequestDetailScreen } from '@/modules/service-request/screens/ServiceRequestDetailScreen';

const requestId = '83000000-0000-4000-8000-000000000001';
const mockGet = jest.fn();
const mockQuotes = jest.fn();
const mockUnsubscribe = jest.fn();
const mockSubscribe = jest.fn((..._args: unknown[]) => mockUnsubscribe);
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/auth/auth-context', () => ({ useAuth: () => ({ user: { id: 'profile-1' } }) }));
jest.mock('@/modules/avatar/use-context-avatars', () => ({ useContextAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/components/UserAvatar', () => ({ UserAvatar: () => null }));
jest.mock('@/modules/service-request/service-request-realtime', () => ({ subscribeToRequestChanges: (...args: unknown[]) => mockSubscribe(...args) }));
jest.mock('@/modules/service-request/service-request-service', () => ({ getMyServiceRequest: () => mockGet(), cancelMyServiceRequest: jest.fn() }));
jest.mock('@/modules/quote/quote-service', () => ({
  listMyServiceRequestQuotes: () => mockQuotes(), acceptServiceRequestQuote: jest.fn(), createServiceRequestQuote: jest.fn(),
}));

const detail = (overrides: Record<string, unknown> = {}) => ({
  request_id: requestId, perspective: 'customer', customer_display_name: 'Carla C.', worker_display_name: 'Ana P.', service_title: 'Grifería',
  status: 'pending', description: 'Cambiar el grifo.', preferred_date: null, preferred_time: null, budget_reference_bob: null,
  job_area_label: 'Equipetrol', address_text: null, exact_latitude: null, exact_longitude: null,
  created_at: '2026-12-25T10:00:00Z', updated_at: '2026-12-25T10:00:00Z', ...overrides,
});
const quote = {
  quote_id: 'q1', revision_number: 1, quote_status: 'pending', amount_bob: 150, message: 'Incluye materiales', valid_until: null, created_at: '2026-12-25T11:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue(detail());
  mockQuotes.mockResolvedValue([]);
});

jest.setTimeout(30000);
describe('IMP-073 live quotes on the request', () => {
  test('a quote received while the screen is open appears without reopening it', async () => {
    const screen = await render(<ServiceRequestDetailScreen requestIdParam={requestId} />);
    await waitFor(() => expect(screen.getByText('Cambiar el grifo.')).toBeTruthy());
    expect(mockSubscribe).toHaveBeenCalledWith('profile-1', requestId, expect.any(Function));
    expect(screen.queryByText('Incluye materiales')).toBeNull();

    mockGet.mockResolvedValue(detail({ status: 'quoted' }));
    mockQuotes.mockResolvedValue([quote]);
    await act(async () => { (mockSubscribe.mock.calls[0][2] as () => void)(); });
    await waitFor(() => expect(screen.getByText('Incluye materiales')).toBeTruthy());
  });

  test('a failed live refresh keeps the request on screen', async () => {
    const screen = await render(<ServiceRequestDetailScreen requestIdParam={requestId} />);
    await waitFor(() => expect(screen.getByText('Cambiar el grifo.')).toBeTruthy());
    mockGet.mockRejectedValue(new Error('Network request failed'));
    await act(async () => { (mockSubscribe.mock.calls[0][2] as () => void)(); });
    expect(screen.getByText('Cambiar el grifo.')).toBeTruthy();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  test('stops listening when the screen closes', async () => {
    const screen = await render(<ServiceRequestDetailScreen requestIdParam={requestId} />);
    await waitFor(() => expect(mockSubscribe).toHaveBeenCalled());
    await screen.unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
