import type { MarketplaceMapPoint, MarketplaceResult } from '@/modules/marketplace/types';

export type MarketplaceWorkerMapProps = {
  avatarPaths: Record<string, string>;
  points: MarketplaceMapPoint[];
  results: MarketplaceResult[];
  onOpen: (workerId: string) => void;
};
