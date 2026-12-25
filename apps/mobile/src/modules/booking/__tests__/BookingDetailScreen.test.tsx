import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { BookingDetailScreen } from '@/modules/booking/screens/BookingDetailScreen';

const bookingId = '85000000-0000-4000-8000-000000000001';
const mockBooking = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() },
  useFocusEffect: (effect: () => void) => { const React = jest.requireActual('react'); React.useEffect(effect, [effect]); },
}));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/avatar/use-context-avatars', () => ({ useContextAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/components/UserAvatar', () => ({ UserAvatar: () => null }));
jest.mock('@/modules/booking/components/BookingOperationsPanel', () => ({ BookingOperationsPanel: () => null }));
jest.mock('@/modules/booking/rebook', () => ({ useRebookOptions: () => new Map(), openRebook: jest.fn() }));
jest.mock('@/modules/review/review-service', () => ({ getMyBookingReview: jest.fn(async () => null) }));
jest.mock('@/modules/booking/booking-service', () => ({
  getMyBooking: () => mockBooking(),
  getMyBookingOperations: jest.fn(async () => ({ my_cases: [], schedule_history: [], pending_proposal: null })),
  transitionBooking: jest.fn(),
}));

const booking = (overrides: Record<string, unknown> = {}) => ({
  booking_id: bookingId, perspective: 'worker', customer_display_name: 'Carla C.', worker_display_name: 'Ana P.',
  service_request_id: '83000000-0000-4000-8000-000000000001', service_title: 'Instalación eléctrica', agreed_price_bob: 425,
  scheduled_at: '2099-10-15T14:30:00Z', booking_status: 'scheduled', started_at: null, completion_requested_at: null, completed_at: null,
  created_at: '2026-10-01T12:00:00Z', updated_at: '2026-10-01T12:00:00Z', job_description: 'Revisar instalación.', job_area_label: 'Equipetrol',
  exact_latitude: -17.78, exact_longitude: -63.18, address_text: 'Calle 1', status_history: [], ...overrides,
});

let openURL: jest.SpyInstance;
beforeEach(() => { openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true); });
afterEach(() => openURL.mockRestore());

async function open(overrides: Record<string, unknown> = {}) {
  mockBooking.mockResolvedValue(booking(overrides));
  const screen = await render(<BookingDetailScreen bookingIdParam={bookingId} />);
  await waitFor(() => expect(screen.getByText('Revisar instalación.')).toBeTruthy());
  return screen;
}

jest.setTimeout(30000);
describe('IMP-073 "Cómo llegar"', () => {
  test('opens the job coordinates for the worker', async () => {
    const screen = await open();
    await fireEvent.press(screen.getByText('Cómo llegar'));
    expect(openURL).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=-17.78%2C-63.18');
  });

  test('explains what to do when no map can be opened', async () => {
    openURL.mockRejectedValue(new Error('no app'));
    const screen = await open();
    await fireEvent.press(screen.getByText('Cómo llegar'));
    await waitFor(() => expect(screen.getByText(/No pudimos abrir el mapa/)).toBeTruthy());
  });

  test.each([
    ['missing coordinates', { exact_latitude: 0, exact_longitude: 0 }],
    ['the customer', { perspective: 'customer' }],
    ['a cancelled job', { booking_status: 'cancelled' }],
  ])('is hidden for %s', async (_label, overrides) => {
    const screen = await open(overrides);
    expect(screen.queryByText('Cómo llegar')).toBeNull();
  });
});
