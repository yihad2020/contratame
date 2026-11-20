import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, sizing, spacing, typography } from '@/constants/theme';
import {
  formatSupportDate,
  supportCategoryLabels,
  supportFailureMessage,
  supportStatusLabels,
  supportStatusTone,
} from '@/modules/support/support-model';
import { listMySupportTickets } from '@/modules/support/support-service';
import type { SupportTicket } from '@/modules/support/types';

export function SupportTicketsScreen() {
  const [items, setItems] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setFailure(null);
    try {
      const next = await listMySupportTickets(0, 50);
      if (request === requestRef.current) setItems(next);
    } catch (cause) {
      if (request === requestRef.current) setFailure(supportFailureMessage(cause));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { requestRef.current += 1; };
  }, [load]));

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="SOPORTE" title="Mis consultas" subtitle="Estado y respuestas del equipo de soporte." />}>
      <AppButton icon="plus" label="Nueva consulta" onPress={() => router.push('/(app)/support/new' as never)} variant="secondary" />
      {loading && items.length === 0 ? <View style={styles.center}><ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Cargando consultas…</Text></View> : null}
      {failure ? <View style={styles.center}><ErrorMessage>{failure}</ErrorMessage><AppButton label="Reintentar" onPress={() => void load()} /></View> : null}
      {!loading && !failure && items.length === 0 ? <Text style={styles.muted}>Aún no enviaste consultas.</Text> : null}
      {items.map((ticket) => (
        <Pressable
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingTop: spacing.lg },
  center: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  muted: { color: colors.textSecondary, ...typography.caption },
  card: { gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderBottomWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.surfaceMuted },
  cardTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  cardCopy: { flex: 1, gap: spacing.xxs },
  subject: { color: colors.text, ...typography.bodyStrong },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  openLabel: { color: colors.primary, ...typography.label },
});
