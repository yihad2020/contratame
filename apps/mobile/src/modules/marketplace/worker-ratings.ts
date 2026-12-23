import { useEffect, useMemo, useState } from 'react';

import type { SearchRating } from '@/modules/marketplace/search/search-engine';
import { getPublicWorkerReputation } from '@/modules/review/review-service';

const RATING_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { expiresAt: number; rating: SearchRating | null }>();

/**
 * Public ratings for the workers on screen. There is no batch RPC, so only visible
 * workers are requested, cached for a few minutes. Failures simply hide the rating.
 */
export async function loadWorkerRatings(workerIds: string[]): Promise<Map<string, SearchRating>> {
  const ids = [...new Set(workerIds)];
  await Promise.all(ids.map(async (id) => {
    const cached = cache.get(id);
    if (cached && cached.expiresAt > Date.now()) return;
    try {
      const reputation = await getPublicWorkerReputation(id, 0, 1);
      const rating = reputation && reputation.average_rating !== null && reputation.review_count > 0
        ? { average: reputation.average_rating, count: reputation.review_count }
        : null;
      cache.set(id, { expiresAt: Date.now() + RATING_TTL_MS, rating });
    } catch {
      // Ratings are complementary: search keeps working without them.
    }
  }));
  const ratings = new Map<string, SearchRating>();
  ids.forEach((id) => {
    const rating = cache.get(id)?.rating;
    if (rating) ratings.set(id, rating);
  });
  return ratings;
}

export function clearWorkerRatingsCache() {
  cache.clear();
}

export function useWorkerRatings(workerIds: string[]): ReadonlyMap<string, SearchRating> {
  const key = useMemo(() => [...new Set(workerIds)].sort().join(','), [workerIds]);
  const [ratings, setRatings] = useState<ReadonlyMap<string, SearchRating>>(new Map());

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    void loadWorkerRatings(key.split(',')).then((next) => { if (active) setRatings(next); });
    return () => { active = false; };
  }, [key]);

  return ratings;
}
