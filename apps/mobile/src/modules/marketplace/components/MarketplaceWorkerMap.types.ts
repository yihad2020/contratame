import type { SearchRadiusKm } from '@/modules/marketplace/search-radius';
import type { MarketplaceLocation, MarketplaceMapPoint, MarketplaceResult } from '@/modules/marketplace/types';

export type MarketplaceWorkerMapProps = {
  avatarPaths: Record<string, string>;
  points: MarketplaceMapPoint[];
  results: MarketplaceResult[];
  onOpen: (workerId: string) => void;
  /** Workers matching the current filters and radius, including pages not loaded yet. */
  totalCount: number;
  userLocation: MarketplaceLocation | null;
  radiusKm: SearchRadiusKm;
  onRadiusChange: (radiusKm: SearchRadiusKm) => void;
  onLocate: () => void;
  locating?: boolean;
  /** A new search is running; the previous pins stay visible meanwhile. */
  busy?: boolean;
  failure?: string | null;
  onLoadMore?: () => void;
  /** Shows only the button that opens the full-screen map (text search results). */
  compact?: boolean;
};
