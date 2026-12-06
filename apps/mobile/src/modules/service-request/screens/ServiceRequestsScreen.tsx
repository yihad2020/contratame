import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { CardActionBar, ListCard, MetaRow } from '@/components/ui/ListCard';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { usePerspective } from '@/modules/perspective/perspective-context';
import { perspectiveCopy } from '@/modules/perspective/perspective-model';
import { serviceRequestFailureMessage } from '@/modules/service-request/service-request-errors';
import {
  formatRequestDate,
  mergeServiceRequestPages,
  serviceRequestStatusLabels,
} from '@/modules/service-request/service-request-model';
import {
  listMyServiceRequests,
} from '@/modules/service-request/service-request-service';
import type {
  ServiceRequestListItem,
  ServiceRequestPerspective,
  ServiceRequestStatus,
} from '@/modules/service-request/types';

export function ServiceRequestsScreen() {
  const { perspective, canUseWorkerMode } = usePerspective();
  const loadedPerspectiveRef = useRef<ServiceRequestPerspective | null>(null);
  const [items, setItems] = useState<ServiceRequestListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pageFailure, setPageFailure] = useState<string | null>(null);
  const requestRef = useRef(0);
  const avatarPaths = useContextAvatarPaths('request', items.map((item) => item.request_id));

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
    }
    else { setLoadingPage(true); setPageFailure(null); }
    try {
      const next = await listMyServiceRequests(currentPerspective, offset);
      if (request !== requestRef.current) return;
      setItems((current) => reset ? next : mergeServiceRequestPages(current, next));
      setTotalCount((current) => next[0]?.total_count ?? (reset ? 0 : current));
    } catch (cause) {
      if (request !== requestRef.current) return;
      const message = serviceRequestFailureMessage(cause);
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
      header={<MarketplaceHeader brand title="Solicitudes" subtitle={perspectiveCopy[perspective].requestsSubtitle} />}
    >
      {canUseWorkerMode ? (
        <View accessibilityLabel={`${perspectiveCopy[perspective].label}. Cambia el modo desde Inicio.`} style={styles.modeRow}>
          <AppIcon name={perspective === 'worker' ? 'briefcase' : 'account'} color={colors.primary} size={sizing.iconSm} />
          <Text style={styles.modeLabel}>{perspectiveCopy[perspective].label}</Text>
          <Text style={styles.modeHint}>Cambia el modo desde Inicio.</Text>
        </View>
      ) : null}
      <AppButton
        label="Ver mis trabajos contratados"
        icon="briefcase"
        variant="secondary"
        onPress={() => router.push('/(app)/bookings' as never)}
      />
      {!loading && !failure ? <Text style={styles.count}>{totalCount} solicitud{totalCount === 1 ? '' : 'es'}</Text> : null}
      {loading && items.length === 0 ? <View accessibilityLabel="Cargando solicitudes" accessibilityRole="progressbar" style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Cargando solicitudes…</Text></View> : null}
      {failure ? <View style={styles.feedback}><ErrorMessage>{failure}</ErrorMessage><AppButton label="Reintentar" onPress={() => void load(perspective, 0, true)} /></View> : null}
      {!loading && !failure && items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><AppIcon name="briefcase" color={colors.primary} size={sizing.iconLg} /></View>
          <Text style={styles.emptyTitle}>{perspectiveCopy[perspective].emptyRequestsTitle}</Text>
          <Text style={styles.muted}>{perspectiveCopy[perspective].emptyRequestsBody}</Text>
          {perspective === 'customer' ? <AppButton label="Explorar trabajadores" onPress={() => router.push('/(app)/explore' as never)} /> : null}
        </View>
      ) : null}
      <View style={styles.list}>
        {items.map((item) => <RequestCard avatarPath={avatarPaths[item.request_id]} key={item.request_id} item={item} />)}
      </View>
      {pageFailure ? <View style={styles.feedback}><ErrorMessage>{pageFailure}</ErrorMessage><AppButton label="Reintentar página" variant="secondary" onPress={() => void load(perspective, items.length, false)} /></View> : null}
      {hasMore ? <AppButton label="Cargar más" variant="secondary" loading={loadingPage} onPress={() => void load(perspective, items.length, false)} /> : null}
    </Screen>
  );
}


function RequestCard({ item, avatarPath }: { item: ServiceRequestListItem; avatarPath?: string }) {
  return (
    <ListCard
      accessibilityLabel={`Ver solicitud ${item.service_title} con ${item.counterpart_display_name}`}
      onPress={() => router.push({ pathname: '/(app)/request/[requestId]', params: { requestId: item.request_id } } as never)}
    >
      <View style={styles.cardTop}>
        <UserAvatar name={item.counterpart_display_name} path={avatarPath} size={44} />
        <View style={styles.cardCopy}>
          <Text style={styles.service}>{item.service_title}</Text>
          <Text style={styles.counterpart}>{item.perspective === 'customer' ? 'Trabajador' : 'Cliente'}: {item.counterpart_display_name}</Text>
        </View>
        <StatusBadge label={serviceRequestStatusLabels[item.status]} tone={statusTone(item.status)} />
      </View>
      <Text numberOfLines={2} style={styles.description}>{item.description}</Text>
      <MetaRow icon="location" label={item.job_area_label} />
      <MetaRow icon="time" label={`${formatRequestDate(item.preferred_date)}${item.preferred_time ? ` · ${item.preferred_time}` : ''}`} />
      <CardActionBar label="Ver detalle" />
    </ListCard>
  );
}

function statusTone(status: ServiceRequestStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'pending') return 'warning';
  if (status === 'quoted') return 'info';
  if (status === 'accepted') return 'success';
  return 'danger';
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  cardCopy: { flex: 1, gap: spacing.xs },
  service: { color: colors.navy, ...typography.section, fontWeight: '800' },
  counterpart: { color: colors.primary, ...typography.caption, fontWeight: '700' },
  description: { color: colors.text, ...typography.body },
});
