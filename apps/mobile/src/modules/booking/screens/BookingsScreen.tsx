import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage } from '@/components/ui/Typography';
import { cardSurface } from '@/components/ui/ListCard';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { usePerspective } from '@/modules/perspective/perspective-context';
import { perspectiveCopy } from '@/modules/perspective/perspective-model';
import { bookingFailureMessage } from '@/modules/booking/booking-errors';
import {
  bookingStatusLabels,
  formatBookingAmount,
  formatBookingDateTime,
  mergeBookingPages,
} from '@/modules/booking/booking-model';
import { listMyBookings } from '@/modules/booking/booking-service';
import { openRebook, useRebookOptions, type RebookOption } from '@/modules/booking/rebook';
import type { BookingListItem, BookingStatus } from '@/modules/booking/types';
import { ReviewPromptCard } from '@/modules/review/components/ReviewPromptCard';
import { usePendingReview } from '@/modules/review/pending-review';
import type { ServiceRequestPerspective } from '@/modules/service-request/types';

export function BookingsScreen() {
  const { perspective, canUseWorkerMode } = usePerspective();
  const loadedPerspectiveRef = useRef<ServiceRequestPerspective | null>(null);
  const [items, setItems] = useState<BookingListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pageFailure, setPageFailure] = useState<string | null>(null);
  const requestRef = useRef(0);
  const avatarPaths = useContextAvatarPaths('booking', items.map((item) => item.booking_id));
  const rebookOptions = useRebookOptions('booking', items
    .filter((item) => item.perspective === 'customer' && item.booking_status === 'completed')
    .map((item) => item.booking_id));
  const pendingReview = usePendingReview(perspective === 'customer');

  const load = useCallback(async (currentPerspective: ServiceRequestPerspective, offset: number, reset: boolean) => {
    const request = ++requestRef.current;
    if (reset) {
      setLoading(true);
      setFailure(null);
      if (loadedPerspectiveRef.current !== currentPerspective) {
        loadedPerspectiveRef.current = currentPerspective;
        setItems([]);
        setTotalCount(0);
        setPageFailure(null);
      }
    } else { setLoadingPage(true); setPageFailure(null); }
    try {
      const next = await listMyBookings(currentPerspective, offset);
      if (request !== requestRef.current) return;
      setItems((current) => reset ? next : mergeBookingPages(current, next));
      setTotalCount((current) => next[0]?.total_count ?? (reset ? 0 : current));
    } catch (cause) {
      if (request !== requestRef.current) return;
      const message = bookingFailureMessage(cause);
      if (reset) setFailure(message); else setPageFailure(message);
    } finally {
      if (request === requestRef.current) {
        if (reset) setLoading(false); else setLoadingPage(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load(perspective, 0, true);
    return () => { requestRef.current += 1; };
  }, [load, perspective]));

  const hasMore = items.length < totalCount;
  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="requests" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="SOLICITUDES" title="Mis trabajos" subtitle={perspectiveCopy[perspective].bookingsSubtitle} />}
    >
      {canUseWorkerMode ? (
        <View accessibilityLabel={`${perspectiveCopy[perspective].label}. Cambia el modo desde Inicio.`} style={styles.modeRow}>
          <AppIcon name={perspective === 'worker' ? 'briefcase' : 'account'} color={colors.primary} size={sizing.iconSm} />
          <Text style={styles.modeLabel}>{perspectiveCopy[perspective].label}</Text>
          <Text style={styles.modeHint}>Cambia el modo desde Inicio.</Text>
        </View>
      ) : null}
      {pendingReview.review ? <ReviewPromptCard {...pendingReview.review} onDismiss={pendingReview.dismiss} /> : null}
      {!loading && !failure ? <Text style={styles.count}>{totalCount} trabajo{totalCount === 1 ? '' : 's'}</Text> : null}
      {loading && items.length === 0 ? <View accessibilityLabel="Cargando trabajos" accessibilityRole="progressbar" style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Cargando trabajos…</Text></View> : null}
      {failure ? <View style={styles.feedback}><ErrorMessage>{failure}</ErrorMessage><AppButton label="Reintentar" onPress={() => void load(perspective, 0, true)} /></View> : null}
      {!loading && !failure && items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><AppIcon name="briefcase" color={colors.primary} size={sizing.iconLg} /></View>
          <Text style={styles.emptyTitle}>Aún no tienes trabajos contratados</Text>
          <Text style={styles.muted}>Aparecerán aquí después de aceptar una cotización.</Text>
        </View>
      ) : null}
      <View style={styles.list}>{items.map((item) => <BookingCard avatarPath={avatarPaths[item.booking_id]} key={item.booking_id} item={item} rebook={rebookOptions.get(item.booking_id)} />)}</View>
      {pageFailure ? <View style={styles.feedback}><ErrorMessage>{pageFailure}</ErrorMessage><AppButton label="Reintentar página" variant="secondary" onPress={() => void load(perspective, items.length, false)} /></View> : null}
      {hasMore ? <AppButton label="Cargar más" variant="secondary" loading={loadingPage} onPress={() => void load(perspective, items.length, false)} /> : null}
    </Screen>
  );
}


function BookingCard({ item, avatarPath, rebook }: { item: BookingListItem; avatarPath?: string; rebook?: RebookOption }) {
  return (
    <View style={styles.cardGroup}>
    <Pressable
      accessibilityLabel={`Ver trabajo ${item.service_title} con ${item.counterpart_display_name}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/(app)/booking/[bookingId]', params: { bookingId: item.booking_id } } as never)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardTop}>
        <UserAvatar name={item.counterpart_display_name} path={avatarPath} size={44} />
        <View style={styles.cardCopy}>
          <Text style={styles.service}>{item.service_title}</Text>
          <Text style={styles.counterpart}>{item.perspective === 'customer' ? 'Trabajador' : 'Cliente'}: {item.counterpart_display_name}</Text>
        </View>
        <StatusBadge label={bookingStatusLabels[item.booking_status]} tone={statusTone(item.booking_status)} />
      </View>
      <Text style={styles.price}>{formatBookingAmount(item.agreed_price_bob)}</Text>
      <View style={styles.metaRow}><AppIcon name="time" color={colors.textSecondary} size={sizing.iconSm} /><Text style={styles.meta}>{formatBookingDateTime(item.scheduled_at)}</Text></View>
      <View style={styles.openRow}><Text style={styles.openLabel}>Ver trabajo</Text><AppIcon name="chevronRight" size={sizing.iconSm} /></View>
    </Pressable>
    {rebook ? <AppButton accessibilityLabel={`Volver a contratar a ${item.counterpart_display_name}`} icon="refresh" label="Volver a contratar" onPress={() => openRebook(rebook)} variant="secondary" /> : null}
    </View>
  );
}

function statusTone(status: BookingStatus): 'success' | 'warning' | 'danger' {
  if (status === 'completed') return 'success';
  if (status === 'cancelled') return 'danger';
  return 'warning';
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.lg, backgroundColor: colors.primarySoft },
  modeLabel: { color: colors.primary, ...typography.label, fontWeight: '700' },
  modeHint: { color: colors.textSecondary, ...typography.caption },
  count: { color: colors.textSecondary, ...typography.caption },
  loading: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  feedback: { gap: spacing.md },
  empty: { minHeight: 260, gap: spacing.md, justifyContent: 'center', padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  emptyIcon: { width: 58, height: 58, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.navy, textAlign: 'center', ...typography.title },
  muted: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  list: { gap: spacing.md },
  cardGroup: { gap: spacing.sm },
  card: { gap: spacing.md, ...cardSurface },
  pressed: { opacity: 0.76 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  cardCopy: { flex: 1, gap: spacing.xs },
  service: { color: colors.navy, ...typography.section },
  counterpart: { color: colors.primary, ...typography.caption, fontWeight: '700' },
  price: { color: colors.success, ...typography.bodyStrong },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { flex: 1, color: colors.textSecondary, ...typography.caption },
  openRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  openLabel: { color: colors.primary, ...typography.label },
});
