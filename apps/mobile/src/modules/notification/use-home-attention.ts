import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { notificationFailureMessage } from '@/modules/notification/notification-errors';
import { notificationRoute } from '@/modules/notification/notification-model';
import { subscribeToOwnNotifications } from '@/modules/notification/notification-realtime';
import {
  getMyNotificationUnreadCount,
  listMyNotifications,
  markMyNotificationRead,
} from '@/modules/notification/notification-service';
import {
  ATTENTION_SCAN_SIZE,
  selectHomeAttention,
  type AttentionMode,
  type HomeAttention,
} from '@/modules/notification/notification-attention';
import type { AppNotification } from '@/modules/notification/types';

export type HomeAttentionState = {
  loading: boolean;
  failure: string | null;
  attention: HomeAttention | null;
  unreadCount: number | null;
  opening: boolean;
};

export const NOTIFICATION_FALLBACK_ROUTE = {
  pathname: '/(app)/notifications',
  params: { unavailable: '1' },
} as const;

/**
 * Home pending-task state (RF-136..RF-140). Reuses the owner-only MOD-11
 * contracts and the same Realtime-triggered reconciliation used by the
 * notification center: every change re-reads the canonical inbox.
 */
export function useHomeAttention(profileId: string | null, mode: AttentionMode | null = null) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [scannedPageWasFull, setScannedPageWasFull] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const activeRef = useRef(true);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  const profileRef = useRef(profileId);

  const load = useCallback(async () => {
    if (!profileId) return;
    if (inFlightRef.current) { pendingRef.current = true; return; }
    inFlightRef.current = true;
    const requested = profileId;
    try {
      do {
        pendingRef.current = false;
        const [page, count] = await Promise.all([
          listMyNotifications(null, ATTENTION_SCAN_SIZE),
          getMyNotificationUnreadCount(),
        ]);
        if (!activeRef.current || profileRef.current !== requested) return;
        setItems(page);
        setScannedPageWasFull(page.length === ATTENTION_SCAN_SIZE);
        setUnreadCount(count);
        setFailure(null);
      } while (pendingRef.current && activeRef.current);
    } catch (cause) {
      if (activeRef.current && profileRef.current === requested) {
        setFailure(notificationFailureMessage(cause));
      }
    } finally {
      inFlightRef.current = false;
      if (activeRef.current && profileRef.current === requested) setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    activeRef.current = true;
    profileRef.current = profileId;
    const unsubscribe = profileId
      ? subscribeToOwnNotifications(profileId, () => { void load(); }, (state) => {
        if (state === 'connected') void load();
      })
      : () => {};
    return () => { activeRef.current = false; unsubscribe(); };
  }, [load, profileId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const attention = selectHomeAttention(items, { mode, scannedPageWasFull });

  const open = useCallback(async () => {
    const current = attention?.primary;
    if (!current || opening) return;
    setOpening(true);
    try {
      if (!current.read_at) {
        try {
          const result = await markMyNotificationRead(current.notification_id);
          setItems((previous) => previous.map((item) => item.notification_id === result.notificationId
            ? { ...item, read_at: result.readAt }
            : item));
        } catch (cause) {
          // Navigation stays safe even if the idempotent read fails; the item stays unread.
          if (__DEV__) console.warn('[IMP-026] mark read from Home failed', cause);
        }
      }
      const target = notificationRoute(current);
      router.push((target ?? NOTIFICATION_FALLBACK_ROUTE) as never);
    } finally {
      if (activeRef.current) setOpening(false);
      void load();
    }
  }, [attention?.primary, load, opening]);

  const state: HomeAttentionState = { loading, failure, attention, unreadCount, opening };
  return { ...state, reload: load, open };
}
