import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { StyleSheet } from 'react-native';

import { ExploreScreen } from '@/modules/marketplace/screens/ExploreScreen';
import type { MarketplaceFilters, MarketplaceResult } from '@/modules/marketplace/types';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('@/components/ui/Screen', () => {
  const { View } = jest.requireActual('react-native');
  return { Screen: ({ children }: { children?: unknown }) => <View>{children as never}</View> };
});
jest.mock('@/modules/avatar/use-worker-avatars', () => ({ useWorkerAvatarPaths: () => ({}) }));
jest.mock('@/modules/avatar/avatar-service', () => ({ getAvatarSignedUrl: jest.fn().mockResolvedValue(null) }));
jest.mock('@/modules/marketplace/use-marketplace-map-points', () => ({ useMarketplaceMapPoints: () => [] }));
jest.mock('@/modules/marketplace/worker-ratings', () => ({ useWorkerRatings: () => new Map() }));
jest.mock('@/modules/worker-summary/use-worker-summaries', () => ({ useWorkerSummaries: () => new Map() }));
jest.mock('@/modules/favorite/use-worker-favorites', () => ({ useWorkerFavorites: () => ({ states: new Map([['ana', false]]), toggle: jest.fn() }) }));
let mockOwnWorkerId: string | null = null;
jest.mock('@/modules/worker/own-worker', () => ({ useOwnWorkerId: () => mockOwnWorkerId }));
jest.mock('@/modules/marketplace/components/MarketplaceWorkerMap', () => ({ MarketplaceWorkerMap: () => null }));
const mockGranted = jest.fn();
const mockRequest = jest.fn();
jest.mock('@/modules/marketplace/customer-location', () => ({
  readGrantedLocation: () => mockGranted(), requestCustomerLocation: () => mockRequest(),
}));
const mockSearch = jest.fn();
const mockSmart = jest.fn();
jest.mock('@/modules/marketplace/marketplace-service', () => ({
  MARKETPLACE_PAGE_SIZE: 12,
  loadMarketplaceCategories: async () => [
    { id: 'cat-plumbing', slug: 'plomeria', name: 'Plomería', icon_key: 'water', sort_order: 1 },
    { id: 'cat-electric', slug: 'electricidad', name: 'Electricidad', icon_key: 'bolt', sort_order: 2 },
  ],
  searchMarketplace: (...args: unknown[]) => mockSearch(...args),
}));
jest.mock('@/modules/marketplace/search/smart-search-service', () => ({ searchMarketplaceSmart: (...args: unknown[]) => mockSmart(...args) }));

const here = { latitude: -17.78, longitude: -63.18 };
const ana: MarketplaceResult = {
  worker_id: 'ana', display_name: 'Ana P.', professional_bio: null, years_experience: 5, public_area_label: 'Centro', city: 'Santa Cruz',
  department: 'Santa Cruz', service_radius_m: 10000, service_id: 's', category_id: 'cat-plumbing', category_name: 'Plomería',
  category_slug: 'plomeria', service_title: 'Grifería', service_description: null, pricing_type: 'quote', price_bob: null,
  distance_m: null, total_count: 1, is_verified: true,
};

jest.setTimeout(30000);
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockOwnWorkerId = null;
  mockGranted.mockResolvedValue(null);
  mockSearch.mockResolvedValue([ana]);
  mockSmart.mockImplementation(async (filters: MarketplaceFilters) => {
    const { interpretSearch } = jest.requireActual('@/modules/marketplace/search/search-engine');
    return { results: [{ ...ana, match_cue: 'Relacionado con «fuga»' }], interpretation: interpretSearch(filters.query), partial: false };
  });
});

const lastFilters = () => mockSearch.mock.calls.at(-1)?.[0] as MarketplaceFilters;

describe('IMP-072 own card', () => {
  test('hides the heart only on your own card', async () => {
    const other = await render(<ExploreScreen />);
    await waitFor(() => expect(other.getByLabelText('Guardar a Ana P. en favoritos')).toBeTruthy());
    await other.unmount();
    mockOwnWorkerId = 'ana';
    const own = await render(<ExploreScreen />);
    await waitFor(() => expect(own.getByText('Ana P.')).toBeTruthy());
    expect(own.queryByLabelText('Guardar a Ana P. en favoritos')).toBeNull();
  });
});

describe('IMP-069 ExploreScreen', () => {
  test('text search explains the match and can be cleared', async () => {
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('1 resultado')).toBeTruthy());
    const field = screen.getByLabelText('Buscar oficios o servicios');
    await fireEvent.changeText(field, 'fuga');
    expect(screen.getByLabelText('Ver la categoría Plomería')).toBeTruthy();
    await fireEvent(field, 'submitEditing');
    await waitFor(() => expect(screen.getByText('Resultados para «fuga»')).toBeTruthy());
    expect(screen.getByText('Relacionado con «fuga»')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Borrar búsqueda'));
    await waitFor(() => expect(screen.getByText('Trabajadores')).toBeTruthy());
  });

  test('Inicio category opens already filtered and Inicio search focuses the field', async () => {
    mockParams = { category: 'plomeria', focus: '1' };
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('Trabajadores de Plomería')).toBeTruthy());
    expect(lastFilters().categoryId).toBe('cat-plumbing');
    expect(screen.getByLabelText('Buscar oficios o servicios').props.autoFocus).toBe(true);
  });

  test('an already granted location puts the nearest first', async () => {
    mockGranted.mockResolvedValue(here);
    await render(<ExploreScreen />);
    await waitFor(() => expect(lastFilters()).toEqual(expect.objectContaining({ location: here, sort: 'distance' })));
    expect(mockRequest).not.toHaveBeenCalled();
  });

  test('a silent location never leaves Explorar empty', async () => {
    mockGranted.mockResolvedValue(here);
    mockSearch.mockImplementation(async (filters: MarketplaceFilters) => (filters.location ? [] : [ana]));
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText(/Te mostramos los de otras zonas/)).toBeTruthy());
    expect(screen.getByText('Ana P.')).toBeTruthy();
  });

  test('choosing a radius asks for location, filters, and offers to widen it when empty', async () => {
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    mockRequest.mockResolvedValue({ ok: true, coordinate: here });
    mockSearch.mockImplementation(async (filters: MarketplaceFilters) => (filters.radiusM === 2000 ? [] : [ana]));
    await fireEvent.press(screen.getByLabelText('Buscar a menos de 2 km'));
    await waitFor(() => expect(screen.getByText('No hay trabajadores a menos de 2 km.')).toBeTruthy());
    expect(lastFilters()).toEqual(expect.objectContaining({ location: here, radiusM: 2000 }));
    await act(async () => { fireEvent.press(screen.getByLabelText('Ampliar radio a 5 km')); });
    await waitFor(() => expect(screen.getByText('1 resultado a menos de 5 km')).toBeTruthy());
  });

  test('declining the location keeps the results', async () => {
    mockRequest.mockResolvedValue({ ok: false, reason: 'denied' });
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Cerca de mí'));
    await waitFor(() => expect(screen.getByText(/No diste permiso/)).toBeTruthy());
    expect(screen.getByText('Ana P.')).toBeTruthy();
  });

  test('a failed location update keeps the previous location and says why', async () => {
    mockGranted.mockResolvedValue(here);
    mockRequest.mockResolvedValue({ ok: false, reason: 'unavailable' });
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('Ubicación')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Actualizar mi ubicación'));
    await waitFor(() => expect(screen.getByText(/no pudo obtener la ubicación.*usamos tu ubicación anterior/)).toBeTruthy());
    expect(lastFilters().location).toEqual(here);
    expect(screen.getByLabelText('Actualizar mi ubicación')).toBeTruthy();
  });

  test('every radius option is laid out in a wrapping row, not in a horizontal scroller', async () => {
    const screen = await render(<ExploreScreen />);
    await waitFor(() => expect(screen.getByText('Ana P.')).toBeTruthy());
    for (const label of ['2 km', '5 km', '10 km', '25 km', 'Sin límite']) expect(screen.getByText(label)).toBeTruthy();
    const row = screen.getByLabelText('Buscar a menos de 2 km').parent;
    expect(StyleSheet.flatten(row?.props.style)).toEqual(expect.objectContaining({ flexDirection: 'row', flexWrap: 'wrap' }));
  });
});
