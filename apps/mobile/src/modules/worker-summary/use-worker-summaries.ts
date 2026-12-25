import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import type { WorkerSummary } from '@/modules/worker-summary/worker-summary-model';
import { loadWorkerSummaries } from '@/modules/worker-summary/worker-summary-service';

/**
 * Availability and trust figures for the workers on screen, refreshed on focus.
 * They complement the card: if they cannot be loaded, nothing is shown in their place.
 */
export function useWorkerSummaries(workerIds: string[]): ReadonlyMap<string, WorkerSummary> {
  const key = useMemo(() => [...new Set(workerIds)].sort().join(','), [workerIds]);
  const [summaries, setSummaries] = useState<ReadonlyMap<string, WorkerSummary>>(new Map());

  useFocusEffect(useCallback(() => {
    if (!key) return undefined;
    let active = true;
    void loadWorkerSummaries(key.split(','))
      .then((next) => { if (active) setSummaries(next); })
      .catch((cause) => { if (__DEV__) console.warn('[IMP-071] worker summaries unavailable', cause); });
    return () => { active = false; };
  }, [key]));

  return summaries;
}
