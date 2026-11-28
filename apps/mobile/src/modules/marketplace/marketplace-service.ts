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

export async function searchMarketplace(
  filters: MarketplaceFilters,
  offset: number,
  limit = MARKETPLACE_PAGE_SIZE,
): Promise<MarketplaceResult[]> {
  const { data, error } = await supabase.rpc(
    'search_marketplace_workers',
    buildMarketplaceRpcParams(filters, offset, limit),
  );
  if (error) throw error;
  const rows = (data ?? []) as Omit<MarketplaceResult, 'is_verified'>[];
  const verifications = await loadPublicWorkerVerifications(rows.map((result) => result.worker_id));
  return rows.map((result) => ({
    ...result,
    price_bob: result.price_bob === null ? null : Number(result.price_bob),
    distance_m: result.distance_m === null ? null : Number(result.distance_m),
    total_count: Number(result.total_count),
    is_verified: verifications.get(result.worker_id) === true,
  }));
}

export async function loadMarketplaceMapPoints(workerIds: string[]): Promise<MarketplaceMapPoint[]> {
  const uniqueIds = [...new Set(workerIds)].slice(0, 20);
  if (uniqueIds.length === 0) return [];
  const { data, error } = await supabase.rpc('get_marketplace_worker_map_points', {
    p_worker_ids: uniqueIds,
  });
  if (error) throw error;
  return ((data ?? []) as MarketplaceMapPoint[]).flatMap((point) => {
    if (point.latitude === null || point.latitude === undefined
        || point.longitude === null || point.longitude === undefined) return [];
    const latitude = Number(point.latitude);
    const longitude = Number(point.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      ? [{ worker_id: point.worker_id, latitude, longitude }]
      : [];
  });
}
