import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type RebookOption = {
  bookingId: string;
  workerId: string;
  /** Null when the worker no longer offers that service or a similar one. */
  serviceId: string | null;
  completedAt: string | null;
};

type RebookSource = 'booking' | 'worker';
const BATCH_SIZE = 50;

export function normalizeRebookOption(value: unknown): RebookOption | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.booking_id !== 'string' || typeof row.worker_id !== 'string') return null;
  return {
    bookingId: row.booking_id,
    workerId: row.worker_id,
    serviceId: typeof row.service_id === 'string' ? row.service_id : null,
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
  };
}

/** Real completed bookings with workers who can still be hired, keyed by the id that was asked for. */
export async function loadRebookOptions(source: RebookSource, requestedIds: string[]): Promise<Map<string, RebookOption>> {
  const ids = [...new Set(requestedIds)];
  const options = new Map<string, RebookOption>();
  for (let index = 0; index < ids.length; index += BATCH_SIZE) {
    const batch = ids.slice(index, index + BATCH_SIZE);
    const { data, error } = await supabase.rpc('list_my_rebook_options', source === 'booking'
      ? { p_booking_ids: batch }
      : { p_worker_ids: batch });
    if (error) throw error;
    ((data ?? []) as unknown[]).forEach((row) => {
      const option = normalizeRebookOption(row);
      if (option) options.set(source === 'booking' ? option.bookingId : option.workerId, option);
    });
  }
  return options;
}

export function useRebookOptions(source: RebookSource, ids: string[]): ReadonlyMap<string, RebookOption> {
  const key = useMemo(() => [...new Set(ids)].sort().join(','), [ids]);
  const [options, setOptions] = useState<ReadonlyMap<string, RebookOption>>(new Map());

  useFocusEffect(useCallback(() => {
    if (!key) return undefined;
    let active = true;
    void loadRebookOptions(source, key.split(','))
      .then((next) => { if (active) setOptions(next); })
      .catch((cause) => { if (__DEV__) console.warn('[IMP-071] rebook options unavailable', cause); });
    return () => { active = false; };
  }, [key, source]));

  return options;
}

export function openRebook(option: RebookOption) {
  router.push({
    pathname: '/(app)/worker/[workerId]/request',
    params: { workerId: option.workerId, rebook: '1', ...(option.serviceId ? { serviceId: option.serviceId } : {}) },
  } as never);
}
