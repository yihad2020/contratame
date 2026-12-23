import { supabase } from '@/lib/supabase';
import type { MarketplaceCategory, MarketplaceFilters, MarketplaceMapPoint, MarketplaceResult } from '@/modules/marketplace/types';
import { buildMarketplaceRpcParams } from '@/modules/marketplace/validation';
import { loadPublicWorkerVerifications } from '@/modules/verification/verification-service';

export const MARKETPLACE_PAGE_SIZE = 12;

export async function loadMarketplaceCategories(): Promise<MarketplaceCategory[]> {
  const { data, error } = await supabase
    .from('service_categories')
    .select('id,name,slug,icon_key,sort_order')
    .eq('active', true)
    .order('sort_order')
    .order('id');
  if (error) throw error;
  return (data ?? []) as MarketplaceCategory[];
}

/** Rows as returned by the RPC, before adding the verification of each worker. */
export async function searchMarketplaceRows(
  filters: MarketplaceFilters,
  offset: number,
  limit: number,
): Promise<MarketplaceResult[]> {
  const { data, error } = await supabase.rpc(
    'search_marketplace_workers',
    buildMarketplaceRpcParams(filters, offset, limit),
  );
  if (error) throw error;
  const rows = (data ?? []) as Omit<MarketplaceResult, 'is_verified'>[];
  return rows.map((result) => ({
    ...result,
    price_bob: result.price_bob === null ? null : Number(result.price_bob),
    distance_m: result.distance_m === null ? null : Number(result.distance_m),
    total_count: Number(result.total_count),
    is_verified: false,
  }));
}

export async function withWorkerVerifications<T extends MarketplaceResult>(results: T[]): Promise<T[]> {
  if (results.length === 0) return results;
  const verifications = await loadPublicWorkerVerifications(results.map((result) => result.worker_id));
  return results.map((result) => ({ ...result, is_verified: verifications.get(result.worker_id) === true }));
}

export async function searchMarketplace(
  filters: MarketplaceFilters,
  offset: number,
  limit = MARKETPLACE_PAGE_SIZE,
): Promise<MarketplaceResult[]> {
  return withWorkerVerifications(await searchMarketplaceRows(filters, offset, limit));
}

/** `get_marketplace_worker_map_points` accepts up to 20 ids per call. */
const MAP_POINTS_PER_REQUEST = 20;

export async function loadMarketplaceMapPoints(workerIds: string[]): Promise<MarketplaceMapPoint[]> {
  const uniqueIds = [...new Set(workerIds)];
  const batches = Array.from({ length: Math.ceil(uniqueIds.length / MAP_POINTS_PER_REQUEST) }, (_, index) => (
    uniqueIds.slice(index * MAP_POINTS_PER_REQUEST, (index + 1) * MAP_POINTS_PER_REQUEST)
  ));
  const pages = await Promise.all(batches.map(async (ids) => {
    const { data, error } = await supabase.rpc('get_marketplace_worker_map_points', { p_worker_ids: ids });
    if (error) throw error;
    return (data ?? []) as MarketplaceMapPoint[];
  }));
  return pages.flat().flatMap((point) => {
    if (point.latitude === null || point.latitude === undefined
        || point.longitude === null || point.longitude === undefined) return [];
    const latitude = Number(point.latitude);
    const longitude = Number(point.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      ? [{ worker_id: point.worker_id, latitude, longitude }]
      : [];
  });
}
