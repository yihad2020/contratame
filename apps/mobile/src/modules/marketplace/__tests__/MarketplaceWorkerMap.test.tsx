import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

import { MarketplaceWorkerMap } from '@/modules/marketplace/components/MarketplaceWorkerMap';
import type { MarketplaceResult } from '@/modules/marketplace/types';

jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: jest.fn().mockResolvedValue(null),
}));

const mockMap = { animateToRegion: jest.fn(), fitToCoordinates: jest.fn() };

jest.mock('react-native-maps', () => {
  const ReactModule = jest.requireActual<typeof React>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  const Map = ReactModule.forwardRef(({ children, ...props }: { children?: React.ReactNode }, ref) => {
    ReactModule.useImperativeHandle(ref, () => mockMap);
    return <Native.View testID="map-view" {...props}>{children}</Native.View>;
  });
  const Circle = (props: { radius: number }) => <Native.View testID="radius-circle" {...props} />;
  const Marker = ({ accessibilityLabel, children, onPress }: { accessibilityLabel?: string; children?: React.ReactNode; onPress?: () => void }) => (
    <Native.Pressable accessibilityLabel={accessibilityLabel} accessibilityRole="button" onPress={onPress}>{children}</Native.Pressable>
  );
  return { __esModule: true, default: Map, Circle, Marker, PROVIDER_GOOGLE: 'google' };
});

const result: MarketplaceResult = {
  worker_id: 'worker-a', display_name: 'Miguel R.', professional_bio: 'Trabajo seguro y ordenado.',
  years_experience: 8, public_area_label: 'Centro', city: 'Santa Cruz de la Sierra', department: 'Santa Cruz',
  service_radius_m: 10000, service_id: 'service-a', category_id: 'category-a', category_name: 'Electricidad',
  category_slug: 'electricidad', service_title: 'Diagnóstico eléctrico', service_description: 'Revisión completa.',
  pricing_type: 'quote', price_bob: null, distance_m: null, total_count: 1, is_verified: true,
};

const baseProps = {
  avatarPaths: {}, onLocate: jest.fn(), onRadiusChange: jest.fn(), radiusKm: null, totalCount: 1, userLocation: null,
  points: [{ worker_id: 'worker-a', latitude: -17.77, longitude: -63.17 }], results: [result],
};
const userLocation = { latitude: -17.78, longitude: -63.18 };

beforeEach(() => jest.clearAllMocks());

describe('MarketplaceWorkerMap', () => {
  test('stops loading with a retry when Google Maps never answers, and recovers', async () => {
    jest.useFakeTimers();
    try {
      const screen = await render(<MarketplaceWorkerMap {...baseProps} onOpen={jest.fn()} />);
      // A rejected key still reports the map as ready, but never as loaded.
      await act(async () => { screen.getByTestId('map-view').props.onMapReady(); });
      expect(screen.getByText('Cargando mapa…')).toBeTruthy();
      await act(async () => { jest.advanceTimersByTime(12_000); });
      expect(screen.queryByText('Cargando mapa…')).toBeNull();
      expect(screen.getByText('No pudimos cargar el mapa')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
      expect(screen.getByText('Cargando mapa…')).toBeTruthy();
      await act(async () => { screen.getByTestId('map-view').props.onMapLoaded(); });
      await act(async () => { jest.advanceTimersByTime(12_000); });
      expect(screen.queryByText('Cargando mapa…')).toBeNull();
      expect(screen.queryByText('No pudimos cargar el mapa')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  }, 15000);

  test('opens a compact worker preview and its profile action from a marker', async () => {
    const onOpen = jest.fn();
    const screen = await render(
      <MarketplaceWorkerMap
        {...baseProps}
        onOpen={onOpen}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Ver información de Miguel R.' }));
    expect(screen.getByText('Miguel R.')).toBeTruthy();
    expect(screen.getByText('Electricidad · Diagnóstico eléctrico')).toBeTruthy();
    expect(screen.getByText('Centro · Precio según cotización')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir perfil de Miguel R.' }));
    expect(onOpen).toHaveBeenCalledWith('worker-a');
  }, 15000);

  test('expands to full screen keeping selection and region, and collapses where it was left', async () => {
    const screen = await render(<MarketplaceWorkerMap {...baseProps} onOpen={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver información de Miguel R.' }));
    const region = { latitude: -17.7, longitude: -63.1, latitudeDelta: 0.05, longitudeDelta: 0.05 };
    await act(async () => { screen.getByTestId('map-view').props.onRegionChangeComplete(region); });

    await fireEvent.press(screen.getByRole('button', { name: 'Ver mapa en pantalla completa' }));
    const maps = screen.getAllByTestId('map-view');
    expect(maps).toHaveLength(2);
    expect(maps[1].props.initialRegion).toEqual(region);
    expect(screen.getAllByText('Electricidad · Diagnóstico eléctrico')).toHaveLength(2);

    const moved = { ...region, latitude: -17.6 };
    await act(async () => { maps[1].props.onRegionChangeComplete(moved); });
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar pantalla completa' }));
    expect(screen.getAllByTestId('map-view')).toHaveLength(1);
    expect(mockMap.animateToRegion).toHaveBeenLastCalledWith(moved, 0);
    expect(screen.getByText('Electricidad · Diagnóstico eléctrico')).toBeTruthy();
  }, 15000);

  test('draws the radius, follows it with the camera and shows how many workers are inside', async () => {
    const onRadiusChange = jest.fn();
    const located = { ...baseProps, onOpen: jest.fn(), onRadiusChange, radiusKm: 5, userLocation, results: [{ ...result, distance_m: 1800 }] };
    const screen = await render(<MarketplaceWorkerMap {...located} compact />);
    expect(screen.queryByTestId('map-view')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver en el mapa' }));
    await act(async () => { screen.getByTestId('map-view').props.onMapReady(); });
    expect(screen.getByTestId('radius-circle').props.radius).toBe(5000);
    expect(mockMap.animateToRegion).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 trabajador a menos de 5 km')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver información de Miguel R.' }));
    expect(screen.getByText('1.8 km · Centro · Precio según cotización')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Centrar en mi ubicación' }));
    expect(mockMap.animateToRegion).toHaveBeenCalledTimes(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Buscar a menos de 10 km' }));
    expect(onRadiusChange).toHaveBeenCalledWith(10);
    await screen.rerender(<MarketplaceWorkerMap {...located} compact radiusKm={10} />);
    expect(screen.getByTestId('radius-circle').props.radius).toBe(10000);
    expect(mockMap.animateToRegion).toHaveBeenCalledTimes(3);
  }, 15000);

  test('offers the next radius when nobody is inside, and asks for location when it is missing', async () => {
    const onRadiusChange = jest.fn();
    const onLocate = jest.fn();
    const props = { ...baseProps, compact: true, onLocate, onOpen: jest.fn(), onRadiusChange, points: [], results: [], totalCount: 0 };
    const screen = await render(<MarketplaceWorkerMap {...props} radiusKm={2} userLocation={userLocation} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver en el mapa' }));
    expect(screen.getByText('No hay trabajadores a menos de 2 km.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ampliar radio a 5 km' }));
    expect(onRadiusChange).toHaveBeenCalledWith(5);

    await screen.rerender(<MarketplaceWorkerMap {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Usar mi ubicación' }));
    expect(onLocate).toHaveBeenCalledTimes(1);
  }, 15000);
});
