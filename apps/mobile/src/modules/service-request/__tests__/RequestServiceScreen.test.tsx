import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { RequestServiceScreen } from '@/modules/service-request/screens/RequestServiceScreen';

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
jest.mock('@/modules/service-request/components/RequestLocationPicker', () => {
  const { Text } = jest.requireActual('react-native');
  return { RequestLocationPicker: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <Text onPress={() => onChange({ latitude: -17.78, longitude: -63.18 })}>Marcar en el mapa</Text>
  ) };
});
jest.mock('expo-location', () => ({ reverseGeocodeAsync: jest.fn(async () => []) }));
const mockCreate = jest.fn();
jest.mock('@/modules/service-request/service-request-service', () => ({ createServiceRequest: (...args: unknown[]) => mockCreate(...args) }));
const mockOwnWorkerId = jest.fn();
jest.mock('@/modules/worker/own-worker', () => ({ loadOwnWorkerId: () => mockOwnWorkerId() }));
const mockLoad = jest.fn();
jest.mock('@/modules/public-worker/public-worker-service', () => ({ loadPublicWorkerRequestContext: (...args: unknown[]) => mockLoad(...args) }));

const workerId = '41000000-0000-4000-8000-000000000001';
const service = (service_id: string, title: string) => ({
  service_id, title, category_id: 'c', category_name: 'Plomería', category_slug: 'plomeria', category_icon_key: null, description: null, pricing_type: 'quote', price_bob: null,
});

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  mockOwnWorkerId.mockResolvedValue(null);
  mockLoad.mockResolvedValue({
    worker_id: workerId, display_name: 'Ana P.', public_area_label: 'Centro', city: 'Santa Cruz',
    services: [service('s1', 'Grifería'), service('s2', 'Cañerías')], availability: [], portfolio: [],
  });
});

const selected = (screen: Awaited<ReturnType<typeof render>>) => screen.getAllByRole('radio').map((option) => option.props.accessibilityState.selected);

describe('IMP-071 re-booking', () => {
  test('arrives with the worker and the earlier service chosen', async () => {
    const screen = await render(<RequestServiceScreen rebook serviceIdParam="s2" workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    expect(selected(screen)).toEqual([false, true]);
    expect(screen.getByText(/Ya elegimos el servicio/)).toBeTruthy();
  });

  test('says so when that service is no longer offered', async () => {
    const screen = await render(<RequestServiceScreen rebook serviceIdParam="gone" workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText(/ya no está disponible/)).toBeTruthy());
    expect(selected(screen)).toEqual([false, false]);
  });

  test('a normal request keeps asking for the service without notices', async () => {
    const screen = await render(<RequestServiceScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    expect(selected(screen)).toEqual([false, false]);
    expect(screen.queryByText(/trabajo anterior/)).toBeNull();
  });
});

describe('IMP-072 requesting oneself', () => {
  test('opening the form of your own profile explains it instead of showing the form', async () => {
    mockOwnWorkerId.mockResolvedValue(workerId);
    const screen = await render(<RequestServiceScreen workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Este es tu propio perfil')).toBeTruthy());
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('Ir a Explorar')).toBeTruthy();
  });

  test('a rejection from the server is explained and keeps the request on screen', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const serviceId = '42000000-0000-4000-8000-000000000001';
    mockLoad.mockResolvedValue({
      worker_id: workerId, display_name: 'Ana P.', public_area_label: 'Centro', city: 'Santa Cruz',
      services: [service(serviceId, 'Grifería')], availability: [], portfolio: [],
    });
    mockCreate.mockRejectedValue({ code: '42501', message: 'self service request is not allowed' });
    const screen = await render(<RequestServiceScreen serviceIdParam={serviceId} workerIdParam={workerId} />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Descripción o detalles'), 'Revisar el tablero');
    await fireEvent.press(screen.getByText('Marcar en el mapa'));
    await fireEvent.changeText(screen.getByLabelText('Zona o referencia'), 'Equipetrol');
    await fireEvent.press(screen.getByText('Revisar solicitud'));
    await fireEvent.press(screen.getByText('Enviar solicitud'));
    await waitFor(() => expect(screen.getByText('No puedes solicitarte un servicio a ti mismo. Elige a otro trabajador.')).toBeTruthy());
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Revisar el tablero')).toBeTruthy();
    warn.mockRestore();
  });
});
