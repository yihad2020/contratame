import { useEffect, useMemo, useState } from 'react';

import { loadMarketplaceMapPoints } from '@/modules/marketplace/marketplace-service';
import type { MarketplaceMapPoint } from '@/modules/marketplace/types';

export function useMarketplaceMapPoints(workerIds: string[]) {
  const key = useMemo(() => [...new Set(workerIds)].sort().join(','), [workerIds]);
  const [state, setState] = useState<{ key: string; points: MarketplaceMapPoint[] }>({ key: '', points: [] });

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    void loadMarketplaceMapPoints(key.split(','))
      .then((points) => { if (active) setState({ key, points }); })
      .catch(() => { if (active) setState({ key, points: [] }); });
    return () => { active = false; };
  }, [key]);

  // Keep known pins while the next page loads; the map only draws workers still in the results.
  return key ? state.points : [];
}
