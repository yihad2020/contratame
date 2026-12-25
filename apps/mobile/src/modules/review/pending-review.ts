import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type PendingReview = { bookingId: string; serviceTitle: string; workerName: string };

/** «Ahora no» lasts until the app is closed; a job completed later still asks for its review. */
const dismissedBookingIds = new Set<string>();

export function resetDismissedReviewPrompts() {
  dismissedBookingIds.clear();
}

export function normalizePendingReview(value: unknown): PendingReview | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.booking_id !== 'string' || typeof row.service_title !== 'string' || typeof row.worker_display_name !== 'string') return null;
  return { bookingId: row.booking_id, serviceTitle: row.service_title, workerName: row.worker_display_name };
}

export async function listMyPendingReviews(limit = 5): Promise<PendingReview[]> {
  const { data, error } = await supabase.rpc('list_my_pending_reviews', { p_limit: limit });
  if (error) throw error;
  return ((data ?? []) as unknown[]).flatMap((row) => {
    const pending = normalizePendingReview(row);
    return pending ? [pending] : [];
  });
}

/** Most recent completed booking without a review, checked again every time the screen gets focus. */
export function usePendingReview(enabled: boolean) {
  const [pending, setPending] = useState<PendingReview[]>([]);

  useFocusEffect(useCallback(() => {
    if (!enabled) return undefined;
    let active = true;
    void listMyPendingReviews()
      .then((next) => { if (active) setPending(next.filter((item) => !dismissedBookingIds.has(item.bookingId))); })
      .catch((cause) => { if (__DEV__) console.warn('[IMP-071] pending reviews unavailable', cause); });
    return () => { active = false; };
  }, [enabled]));

  const dismiss = useCallback(() => {
    pending.forEach((item) => dismissedBookingIds.add(item.bookingId));
    setPending([]);
  }, [pending]);

  return { review: enabled ? pending[0] ?? null : null, dismiss };
}

export function normalizeRatingParam(value: string | string[] | undefined): number | null {
  return typeof value === 'string' && /^[1-5]$/.test(value) ? Number(value) : null;
}
