import { render } from '@testing-library/react-native';

import {
  buildMatchmakingCriteria,
  MATCHMAKING_MIN_DURATION_MS,
  MatchmakingLoadingScreen,
  waitForMatchmakingMinimum,
} from '@/modules/marketplace/components/MatchmakingLoadingScreen';
import type { MarketplaceFilters } from '@/modules/marketplace/types';

const filters: MarketplaceFilters = {
  query: null,
  categoryId: '43000000-0000-4000-8000-000000000001',
  city: 'Santa Cruz de la Sierra',
  department: 'Santa Cruz',
  location: null,
  radiusM: null,
  pricingType: null,
  minPriceBob: null,
  maxPriceBob: null,
  minYearsExperience: null,
  availabilityDay: 1,
  sort: 'default',
};

describe('MatchmakingLoadingScreen', () => {
  test('keeps the matchmaking experience visible for a minimum of five seconds', async () => {
    const sleep = jest.fn(async () => undefined);

    await waitForMatchmakingMinimum(1_000, 2_200, sleep);

    expect(MATCHMAKING_MIN_DURATION_MS).toBe(5_000);
    expect(sleep).toHaveBeenCalledWith(3_800);
  });

  test('uses real selected values instead of generic criterion labels', () => {
    expect(buildMatchmakingCriteria(filters, 'Electricidad')).toEqual([
      { icon: 'tools', label: 'Electricidad' },
      { icon: 'location', label: 'Santa Cruz de la Sierra, Santa Cruz' },
      { icon: 'calendar', label: 'Lunes' },
    ]);
  });

  test('renders the search experience without generic or artificial progress copy', async () => {
    const screen = await render(
      <MatchmakingLoadingScreen categoryName="Electricidad" filters={filters} visible />,
    );

    expect(screen.getByText('Electricidad')).toBeTruthy();
    expect(screen.getByText('Santa Cruz de la Sierra, Santa Cruz')).toBeTruthy();
    expect(screen.getByText('Lunes')).toBeTruthy();
    expect(screen.queryByText('¡Ya casi! Estamos preparando tus opciones.')).toBeNull();
    expect(screen.queryByText('Oficio')).toBeNull();
    expect(screen.queryByText('Zona')).toBeNull();
    expect(screen.queryByText('Disponibilidad')).toBeNull();
    expect(screen.queryByText('Esto tomará solo un momento')).toBeNull();
  }, 15000);
});
