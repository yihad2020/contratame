import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, sizing, spacing, typography } from '@/constants/theme';
import {
  formatSupportDate,
  mergeSupportTicketPages,
  supportCategoryLabels,
  supportFailureMessage,
  supportStatusLabels,
  supportStatusTone,
} from '@/modules/support/support-model';
import { listMySupportTickets, SUPPORT_TICKET_PAGE_SIZE } from '@/modules/support/support-service';
import type { SupportTicket } from '@/modules/support/types';

export function SupportTicketsScreen() {
  const [items, setItems] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pageFailure, setPageFailure] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async (offset: number, reset: boolean) => {
    const request = ++requestRef.current;
    if (reset) {
      setLoading(true);
      setFailure(null);
    } else {
      setLoadingPage(true);
      setPageFailure(null);
    }
    try {
      const next = await listMySupportTickets(offset);
      if (request !== requestRef.current) return;
      setItems((current) => reset ? next : mergeSupportTicketPages(current, next));
      setHasMore(next.length === SUPPORT_TICKET_PAGE_SIZE);
    } catch (cause) {
      if (request !== requestRef.current) return;
      const message = supportFailureMessage(cause);
      if (reset) setFailure(message); else setPageFailure(message);
    } finally {
      if (request === requestRef.current) {
        if (reset) setLoading(false); else setLoadingPage(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load(0, true);
    return () => { requestRef.current += 1; };
  }, [load]));

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="SOPORTE" title="Mis consultas" subtitle="Estado y respuestas del equipo de soporte." />}>
      <AppButton icon="plus" label="Nueva consulta" onPress={() => router.push('/(app)/support/new' as never)} variant="secondary" />
      {loading && items.length === 0 ? <View accessibilityLabel="Cargando consultas" accessibilityRole="progressbar" style={styles.center}><ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Cargando consultas…</Text></View> : null}
      {failure ? <View style={styles.center}><ErrorMessage>{failure}</ErrorMessage><AppButton label="Reintentar" onPress={() => void load(0, true)} /></View> : null}
      {!loading && !failure && items.length === 0 ? <Text style={styles.muted}>Aún no enviaste consultas.</Text> : null}
      {items.map((ticket) => (
        <Pressable
          accessibilityLabel={`Ver consulta ${ticket.subject}, ${supportStatusLabels[ticket.status]}`}
          accessibilityRole="button"
          key={ticket.ticket_id}
          onPress={() => router.push({ pathname: '/(app)/support/[ticketId]', params: { ticketId: ticket.ticket_id } } as never)}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <View style={styles.cardTop}>
            <View style={styles.cardCopy}>
              <Text style={styles.subject}>{ticket.subject}</Text>
              <Text style={styles.muted}>{supportCategoryLabels[ticket.category]} · {formatSupportDate(ticket.created_at)}</Text>
            </View>
            <StatusBadge label={supportStatusLabels[ticket.status]} tone={supportStatusTone(ticket.status)} />
          </View>
          <View style={styles.openRow}><Text style={styles.openLabel}>Ver detalle</Text><AppIcon name="chevronRight" size={sizing.iconSm} /></View>
        </Pressable>
      ))}
      {pageFailure ? <View style={styles.pageFeedback}><ErrorMessage>{pageFailure}</ErrorMessage><AppButton label="Reintentar página" variant="secondary" onPress={() => void load(items.length, false)} /></View> : null}
      {hasMore ? <AppButton label="Cargar más" variant="secondary" loading={loadingPage} onPress={() => void load(items.length, false)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingTop: spacing.lg },
  center: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  pageFeedback: { gap: spacing.sm },
  muted: { color: colors.textSecondary, ...typography.caption },
  card: { gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderBottomWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.surfaceMuted },
  cardTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  cardCopy: { flex: 1, gap: spacing.xxs },
  subject: { color: colors.text, ...typography.bodyStrong },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  openLabel: { color: colors.primary, ...typography.label },
});
