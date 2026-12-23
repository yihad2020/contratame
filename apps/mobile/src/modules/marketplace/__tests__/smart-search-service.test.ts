import { searchMarketplaceSmart } from '@/modules/marketplace/search/smart-search-service';
import type { MarketplaceCategory, MarketplaceFilters } from '@/modules/marketplace/types';
import { emptyMarketplaceDraft, validateMarketplaceFilters } from '@/modules/marketplace/validation';
import { clearWorkerRatingsCache } from '@/modules/marketplace/worker-ratings';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
const mockReputation = jest.fn();
jest.mock('@/modules/review/review-service', () => ({ getPublicWorkerReputation: (...args: unknown[]) => mockReputation(...args) }));

type Params = { p_query: string | null; p_category_id: string | null; p_offset: number; p_sort: string; p_radius_m: number | null };

const categories: MarketplaceCategory[] = [
  { id: 'cat-plumbing', slug: 'plomeria', name: 'Plomería', icon_key: 'water', sort_order: 1 },
  { id: 'cat-electric', slug: 'electricidad', name: 'Electricidad', icon_key: 'bolt', sort_order: 2 },
];

const row = (id: string, category: MarketplaceCategory, title: string, total = 1) => ({
  worker_id: id, display_name: id, professional_bio: null, years_experience: 3, public_area_label: 'Centro', city: 'Santa Cruz',
  department: 'Santa Cruz', service_radius_m: 10000, service_id: `${id}-s`, category_id: category.id, category_name: category.name,
  category_slug: category.slug, service_title: title, service_description: null, pricing_type: 'quote', price_bob: null,
  distance_m: '1200', total_count: String(total),
});

function filters(query: string, extra: Partial<MarketplaceFilters> = {}): MarketplaceFilters {
  const checked = validateMarketplaceFilters({ ...emptyMarketplaceDraft, query });
  if (!checked.ok) throw new Error('invalid');
  return { ...checked.value, ...extra };
}

function server(answer: (params: Params) => unknown[] | Error) {
  mockRpc.mockImplementation(async (name: string, params: Params & { p_worker_ids: string[] }) => {
    if (name === 'get_public_worker_verifications') {
      return { data: params.p_worker_ids.map((id) => ({ worker_id: id, is_verified: true })), error: null };
    }
    const result = answer(params);
    return result instanceof Error ? { data: null, error: result } : { data: result, error: null };
  });
}

const searchCalls = () => mockRpc.mock.calls.filter(([name]) => name === 'search_marketplace_workers').map(([, params]) => params as Params);

beforeEach(() => {
  mockRpc.mockReset();
  mockReputation.mockReset().mockResolvedValue(null);
  clearWorkerRatingsCache();
});

describe('IMP-069 hybrid search service', () => {
  test('finds plumbers for «fuga» although the server text filter matches nothing', async () => {
    server((params) => (params.p_category_id === 'cat-plumbing' ? [row('ana', categories[0], 'Grifería y sanitarios')] : []));
    const outcome = await searchMarketplaceSmart(filters('fuga'), categories);
    expect(outcome.results).toEqual([expect.objectContaining({
      worker_id: 'ana', match_cue: 'Relacionado con «fuga»', total_count: 1, distance_m: 1200, is_verified: true,
    })]);
    expect(outcome.partial).toBe(false);
  });

  test('keeps every filter, the radius and the nearest-first order in each request', async () => {
    server(() => []);
    await searchMarketplaceSmart(filters('enchufe', { location: { latitude: -17.78, longitude: -63.18 }, radiusM: 5000 }), categories);
    expect(searchCalls().length).toBeGreaterThan(1);
    searchCalls().forEach((params) => expect(params).toEqual(expect.objectContaining({ p_radius_m: 5000, p_sort: 'distance' })));
  });

  test('stays inside the category chosen by the person', async () => {
    server(() => []);
    await searchMarketplaceSmart(filters('fuga', { categoryId: 'cat-electric' }), categories);
    searchCalls().forEach((params) => expect(params.p_category_id).toBe('cat-electric'));
  });

  test('reads further pages of a large category and merges repeated workers', async () => {
    server((params) => (params.p_category_id !== 'cat-plumbing' ? [row('w0', categories[0], 'Plomería')]
      : params.p_offset === 0 ? Array.from({ length: 20 }, (_, index) => row(`w${index}`, categories[0], 'Plomería', 25))
        : Array.from({ length: 5 }, (_, index) => row(`w${20 + index}`, categories[0], 'Plomería', 25))));
    const outcome = await searchMarketplaceSmart(filters('plomero'), categories);
    expect(outcome.results).toHaveLength(25);
    expect(new Set(outcome.results.map((result) => result.worker_id)).size).toBe(25);
  });

  test('uses public ratings to break ties and survives when they fail', async () => {
    server((params) => (params.p_category_id ? [row('a', categories[0], 'Plomería', 2), row('b', categories[0], 'Plomería', 2)] : []));
    mockReputation.mockImplementation(async (id: string) => (
      id === 'b' ? { worker_id: 'b', average_rating: 4.8, review_count: 6, reviews: [] } : null
    ));
    expect((await searchMarketplaceSmart(filters('plomero'), categories)).results[0].worker_id).toBe('b');
    clearWorkerRatingsCache();
    mockReputation.mockRejectedValue(new Error('offline'));
    expect((await searchMarketplaceSmart(filters('plomero'), categories)).results[0].worker_id).toBe('a');
  });

  test('tolerates one failing source and reports a total failure', async () => {
    server((params) => (params.p_query ? new Error('timeout') : [row('ana', categories[0], 'Plomería')]));
    const outcome = await searchMarketplaceSmart(filters('plomero'), categories);
    expect(outcome.results).toHaveLength(1);
    expect(outcome.partial).toBe(true);
    server(() => new Error('offline'));
    await expect(searchMarketplaceSmart(filters('plomero'), categories)).rejects.toThrow('offline');
  });
});
