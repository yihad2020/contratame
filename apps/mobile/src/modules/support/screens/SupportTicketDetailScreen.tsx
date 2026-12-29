import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import {
  formatSupportDate,
  normalizeTicketId,
  supportCategoryLabels,
  supportFailureMessage,
  supportStatusLabels,
  supportStatusTone,
  textLength,
} from '@/modules/support/support-model';
import { closeMySupportTicket, getMySupportTicket, replyMySupportTicket } from '@/modules/support/support-service';
import type { SupportTicket } from '@/modules/support/types';

export function SupportTicketDetailScreen({ ticketParam, created }: { ticketParam: string | string[] | undefined; created?: boolean }) {
  const ticketId = normalizeTicketId(ticketParam);
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(ticketId ? null : 'No encontramos esta consulta.');
  const [reply, setReply] = useState('');
  const [actionFailure, setActionFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    if (!ticketId) { setLoading(false); return; }
    setLoading(true);
    setFailure(null);
    try {
      const next = await getMySupportTicket(ticketId);
      setTicket(next);
      if (!next) setFailure('No encontramos esta consulta o no pertenece a tu cuenta.');
    } catch (cause) {
      setFailure(supportFailureMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function run(task: () => Promise<SupportTicket>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionFailure(null);
    try { setTicket(await task()); }
    catch (cause) { setActionFailure(supportFailureMessage(cause)); }
    finally { busyRef.current = false; setBusy(false); }
  }

  function sendReply() {
    if (!ticket || textLength(reply) < 2) return;
    void run(async () => {
      const next = await replyMySupportTicket(ticket.ticket_id, reply.trim());
      setReply('');
      return next;
    });
  }

  function close() {
    if (!ticket) return;
    Alert.alert('Cerrar consulta', 'Ya no podrás responder en esta consulta.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar', style: 'destructive', onPress: () => void run(() => closeMySupportTicket(ticket.ticket_id)) },
    ]);
  }

  return (
    <Screen contentStyle={styles.screen} header={<MarketplaceHeader back={() => router.back()} eyebrow="SOPORTE" title="Consulta" subtitle={ticket ? supportCategoryLabels[ticket.category] : undefined} />}>
      {created ? <FeedbackMessage>Recibimos tu consulta. Te avisaremos cuando el equipo responda.</FeedbackMessage> : null}
      {loading && !ticket ? <View style={styles.center}><ActivityIndicator color={colors.primary} /></View> : null}
      {failure ? <View style={styles.center}><ErrorMessage>{failure}</ErrorMessage>{ticketId ? <AppButton label="Reintentar" onPress={() => void load()} /> : null}</View> : null}
      {ticket ? (
        <>
          <View style={styles.header}>
            <Text style={styles.subject}>{ticket.subject}</Text>
            <StatusBadge label={supportStatusLabels[ticket.status]} tone={supportStatusTone(ticket.status)} />
          </View>
          <Text style={styles.meta}>Enviada {formatSupportDate(ticket.created_at)}</Text>
          <View style={[styles.bubble, styles.own]}><Text style={styles.body}>{ticket.description}</Text></View>
          {ticket.messages.map((message) => (
            <View key={message.message_id} style={[styles.bubble, message.is_staff ? styles.staff : styles.own]}>
              <Text style={styles.author}>{message.is_staff ? 'Soporte Contrátame!' : 'Tú'}</Text>
              <Text style={styles.body}>{message.body}</Text>
              <Text style={styles.meta}>{formatSupportDate(message.created_at)}</Text>
            </View>
          ))}
          {ticket.status !== 'closed' ? (
            <View style={styles.replyBox}>
              <FormField helperText={`${textLength(reply)}/2.000`} label="Responder" multiline onChangeText={setReply} value={reply} />
              {actionFailure ? <ErrorMessage>{actionFailure}</ErrorMessage> : null}
              <AppButton disabled={textLength(reply) < 2} icon="send" label="Enviar respuesta" loading={busy} onPress={sendReply} />
              <AppButton disabled={busy} label="Cerrar consulta" onPress={close} variant="ghost" />
            </View>
          ) : <Text style={styles.meta}>Esta consulta está cerrada.</Text>}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingTop: spacing.lg },
  center: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  subject: { flex: 1, color: colors.text, ...typography.section },
  meta: { color: colors.textSecondary, ...typography.caption },
  bubble: { gap: spacing.xs, padding: spacing.md, borderRadius: radii.lg },
  own: { backgroundColor: colors.surfaceMuted },
  staff: { backgroundColor: colors.primarySoft },
  author: { color: colors.navy, ...typography.label },
  body: { color: colors.text, ...typography.body },
  replyBox: { gap: spacing.sm, marginTop: spacing.md },
});
