import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { IconButton } from '@/components/ui/IconButton';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { cardSurface } from '@/components/ui/ListCard';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useWorkerAvatarPaths } from '@/modules/avatar/use-worker-avatars';
import { openRebook, useRebookOptions, type RebookOption } from '@/modules/booking/rebook';
import { favoriteFailureMessage } from '@/modules/favorite/favorite-errors';
import {
  mergeFavoritePages,
  oldestFavoriteCursor,
  removeFavoriteLocally,
} from '@/modules/favorite/favorite-model';
import {
  FAVORITE_PAGE_SIZE,
  listMyWorkerFavorites,
  removeWorkerFavorite,
} from '@/modules/favorite/favorite-service';
import type { FavoriteListItem } from '@/modules/favorite/types';
import { AvailabilityPill } from '@/modules/worker-summary/components/AvailabilityPill';
import { TrustBadges } from '@/modules/worker-summary/components/TrustBadges';
import { useWorkerSummaries } from '@/modules/worker-summary/use-worker-summaries';
import type { WorkerSummary } from '@/modules/worker-summary/worker-summary-model';

export function FavoritesScreen() {
  const [items, setItems] = useState<FavoriteListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestRef = useRef(0);
  const removingRef = useRef(new Set<string>());
  const availableIds = items.filter((item) => item.available).map((item) => item.worker_id);
  const avatarPaths = useWorkerAvatarPaths(availableIds);
  const summaries = useWorkerSummaries(availableIds);
  const rebookOptions = useRebookOptions('worker', availableIds);

  const loadFirstPage = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setLoadingMore(false);
    setFailure(null);
    try {
      const page = await listMyWorkerFavorites(null);
      if (request !== requestRef.current) return;
      setItems(page);
      setHasMore(page.length === FAVORITE_PAGE_SIZE);
    } catch (cause) {
      if (request === requestRef.current) setFailure(favoriteFailureMessage(cause));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  // On focus, because a heart can change in Explorar or in the profile.
  useFocusEffect(useCallback(() => {
    void loadFirstPage();
    return () => { requestRef.current += 1; };
  }, [loadFirstPage]));

  async function loadMore() {
    if (loadingMore) return;
    const cursor = oldestFavoriteCursor(items);
    if (!cursor) return;
    const request = ++requestRef.current;
    setLoadingMore(true);
    setNotice(null);
    try {
      const page = await listMyWorkerFavorites(cursor);
      if (request !== requestRef.current) return;
      setItems((current) => mergeFavoritePages(current, page));
      setHasMore(page.length === FAVORITE_PAGE_SIZE);
    } catch (cause) {
      if (request === requestRef.current) setNotice(favoriteFailureMessage(cause));
    } finally {
      if (request === requestRef.current) setLoadingMore(false);
    }
  }

  async function remove(item: FavoriteListItem) {
    if (removingRef.current.has(item.worker_id)) return;
    removingRef.current.add(item.worker_id);
    // A list requested before this tap must not bring the worker back.
    requestRef.current += 1;
    setLoading(false);
    setLoadingMore(false);
    setNotice(null);
    setItems((current) => removeFavoriteLocally(current, item.worker_id));
    try {
      await removeWorkerFavorite(item.worker_id);
      setNotice('El trabajador se eliminó de tus favoritos.');
    } catch (cause) {
      setItems((current) => mergeFavoritePages(current, [item]));
      setNotice(favoriteFailureMessage(cause));
    } finally {
      removingRef.current.delete(item.worker_id);
    }
  }

  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="profile" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="TU LISTA" title="Favoritos" subtitle="Trabajadores que guardaste para después." />}
    >
      {notice ? <FeedbackMessage tone={notice.includes('eliminó') ? 'success' : 'info'}>{notice}</FeedbackMessage> : null}
      {loading && items.length === 0 ? (
        <View accessibilityRole="progressbar" style={styles.state}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Cargando tus favoritos…</Text>
        </View>
      ) : null}
      {!loading && failure ? (
        <View style={styles.state}>
          <ErrorMessage>{failure}</ErrorMessage>
          <AppButton label="Reintentar" onPress={() => void loadFirstPage()} />
        </View>
      ) : null}
      {!loading && !failure && items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><AppIcon name="heartOutline" size={sizing.iconLg} /></View>
          <Text style={styles.emptyTitle}>Aún no guardaste trabajadores</Text>
          <Text style={styles.muted}>Toca el corazón de un trabajador en Explorar para guardarlo aquí.</Text>
          <AppButton label="Explorar trabajadores" onPress={() => router.replace('/(app)/explore' as never)} />
        </View>
      ) : null}
      {!failure ? items.map((item) => (
        <FavoriteCard
          item={item}
          avatarPath={avatarPaths[item.worker_id]}
          key={item.worker_id}
          rebook={rebookOptions.get(item.worker_id)}
          summary={summaries.get(item.worker_id)}
          onRequest={() => router.push({ pathname: '/(app)/worker/[workerId]/request', params: { workerId: item.worker_id } } as never)}
          onOpen={() => router.push({ pathname: '/(app)/worker/[workerId]', params: { workerId: item.worker_id } } as never)}
          onRemove={() => void remove(item)}
        />
      )) : null}
      {hasMore && !failure ? <AppButton label="Cargar más" variant="secondary" loading={loadingMore} onPress={() => void loadMore()} /> : null}
    </Screen>
  );
}

function FavoriteCard({ item, avatarPath, rebook, summary, onOpen, onRemove, onRequest }: {
  item: FavoriteListItem;
  avatarPath?: string;
  /** Present only after a real completed booking with this worker. */
  rebook?: RebookOption;
  summary?: WorkerSummary;
  onOpen: () => void;
  onRequest: () => void;
  onRemove: () => void;
}) {
  if (!item.available) {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.cardIcon}><AppIcon name="briefcase" color={colors.textSecondary} /></View>
          <View style={styles.copy}>
            <Text style={styles.cardTitle}>Trabajador no disponible</Text>
            <Text style={styles.muted}>El perfil dejó de ser público. No mostramos información privada.</Text>
          </View>
        </View>
        <View style={styles.removeAction}><IconButton accessibilityLabel="Quitar de favoritos" icon="trash" tone="danger" onPress={onRemove} /></View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <UserAvatar name={item.display_name ?? 'Trabajador'} path={avatarPath} size={sizing.touchTarget} />
        <View style={styles.copy}>
          <Text style={styles.cardTitle}>{item.display_name}</Text>
          {item.category_name || item.service_title ? <Text style={styles.category}>{item.category_name ?? item.service_title}</Text> : null}
          <Text style={styles.muted}>{item.public_area_label}, {item.city}</Text>
        </View>
        <AppIcon name="chevronRight" color={colors.textSecondary} size={sizing.iconSm} />
      </Pressable>
      {summary ? (
        <>
          <TrustBadges
            averageRating={summary.averageRating}
            completedBookingCount={summary.completedBookingCount}
            // Figures exist only for approved workers, and approval is the verification (ADR-001).
            isVerified
            max={2}
            reviewCount={summary.reviewCount}
          />
          <AvailabilityPill summary={summary} />
        </>
      ) : null}
      <View style={styles.actions}>
        <View style={styles.mainAction}>
          {rebook
            ? <AppButton accessibilityLabel={`Volver a contratar a ${item.display_name}`} icon="refresh" label="Volver a contratar" onPress={() => openRebook(rebook)} />
            : <AppButton accessibilityLabel={`Solicitar servicio a ${item.display_name}`} label="Solicitar servicio" onPress={onRequest} variant="secondary" />}
        </View>
        <IconButton accessibilityLabel={`Quitar a ${item.display_name} de favoritos`} active icon="heart" tone="danger" onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingTop: spacing.xl },
  state: { minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  empty: { minHeight: 280, justifyContent: 'center', gap: spacing.md, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  emptyIcon: { width: 58, height: 58, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.navy, textAlign: 'center', ...typography.title },
  muted: { color: colors.textSecondary, ...typography.body },
  card: { gap: spacing.sm, ...cardSurface },
  row: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radii.md },
  pressed: { opacity: 0.72 },
  cardIcon: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  copy: { flex: 1, gap: spacing.xs },
  removeAction: { alignItems: 'flex-end' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mainAction: { flex: 1 },
  cardTitle: { color: colors.text, ...typography.bodyStrong },
  category: { color: colors.primary, ...typography.label },
});
