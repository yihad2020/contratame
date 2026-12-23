import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { MarketplaceWorkerMap } from '@/modules/marketplace/components/MarketplaceWorkerMap';
import type { MarketplaceResult } from '@/modules/marketplace/types';

jest.mock('@/modules/avatar/avatar-service', () => ({
  getAvatarSignedUrl: jest.fn().mockResolvedValue(null),
}));

jest.mock('react-native-maps', () => {
  const ReactModule = jest.requireActual<typeof React>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  const Map = ReactModule.forwardRef(({ children }: { children?: React.ReactNode }, _ref) => (
    <Native.View>{children}</Native.View>
  ));
  const Marker = ({ accessibilityLabel, children, onPress }: { accessibilityLabel?: string; children?: React.ReactNode; onPress?: () => void }) => (
    <Native.Pressable accessibilityLabel={accessibilityLabel} accessibilityRole="button" onPress={onPress}>{children}</Native.Pressable>
  );
  return { __esModule: true, default: Map, Marker, PROVIDER_GOOGLE: 'google' };
});

const result: MarketplaceResult = {
  worker_id: 'worker-a', display_name: 'Miguel R.', professional_bio: 'Trabajo seguro y ordenado.',
  years_experience: 8, public_area_label: 'Centro', city: 'Santa Cruz de la Sierra', department: 'Santa Cruz',
  service_radius_m: 10000, service_id: 'service-a', category_id: 'category-a', category_name: 'Electricidad',
  category_slug: 'electricidad', service_title: 'Diagnóstico eléctrico', service_description: 'Revisión completa.',
  pricing_type: 'quote', price_bob: null, distance_m: null, total_count: 1, is_verified: true,
};

describe('MarketplaceWorkerMap', () => {
  test('opens a compact worker preview and its profile action from a marker', async () => {
    const onOpen = jest.fn();
    const screen = await render(
      <MarketplaceWorkerMap
        avatarPaths={{}}
        onOpen={onOpen}
        points={[{ worker_id: 'worker-a', latitude: -17.77, longitude: -63.17 }]}
        results={[result]}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Ver información de Miguel R.' }));
    expect(screen.getByText('Miguel R.')).toBeTruthy();
    expect(screen.getByText('Electricidad · Diagnóstico eléctrico')).toBeTruthy();
    expect(screen.getByText('Centro · Precio según cotización')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir perfil de Miguel R.' }));
    expect(onOpen).toHaveBeenCalledWith('worker-a');
  }, 15000);
});
