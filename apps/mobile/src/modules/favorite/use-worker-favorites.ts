import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { favoriteFailureMessage } from '@/modules/favorite/favorite-errors';
import { addWorkerFavorite, listFavoriteWorkerIds, removeWorkerFavorite } from '@/modules/favorite/favorite-service';

/**
 * Favorite state for the workers on screen. The heart changes at once and goes back if
 * the server rejects it. A list requested before a tap never overwrites that tap.
 */
export function useWorkerFavorites(workerIds: string[]) {
  const key = useMemo(() => [...new Set(workerIds)].sort().join(','), [workerIds]);
  const [states, setStates] = useState<ReadonlyMap<string, boolean>>(new Map());
  const clock = useRef(0);
  const touchedAt = useRef(new Map<string, number>());
  const pending = useRef(new Set<string>());

  useFocusEffect(useCallback(() => {
    if (!key) return undefined;
    let active = true;
    const ids = key.split(',');
    const startedAt = ++clock.current;
    void listFavoriteWorkerIds(ids)
      .then((favorites) => {
        if (!active) return;
        setStates((current) => {
          const next = new Map(current);
          ids.forEach((id) => {
            if (!pending.current.has(id) && (touchedAt.current.get(id) ?? 0) < startedAt) next.set(id, favorites.has(id));
          });
          return next;
        });
      })
      .catch((cause) => { if (__DEV__) console.warn('[IMP-071] favorite states unavailable', cause); });
    return () => { active = false; };
  }, [key]));

  const toggle = useCallback(async (workerId: string, wasFavorite: boolean) => {
    if (pending.current.has(workerId)) return;
    const apply = (value: boolean) => {
      touchedAt.current.set(workerId, ++clock.current);
      setStates((current) => new Map(current).set(workerId, value));
    };
    pending.current.add(workerId);
    apply(!wasFavorite);
    try {
      await (wasFavorite ? removeWorkerFavorite(workerId) : addWorkerFavorite(workerId));
    } catch (cause) {
      apply(wasFavorite);
      Alert.alert('No pudimos actualizar tus favoritos', favoriteFailureMessage(cause));
    } finally {
      // A list requested while this was in flight may predate it, so it must not win either.
      touchedAt.current.set(workerId, ++clock.current);
      pending.current.delete(workerId);
    }
  }, []);

  return { states, toggle };
}
