import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { bookingFailureMessage } from '@/modules/booking/booking-errors';
import { bookingCaseStatusLabels, bookingDisputeCategoryLabels, formatBookingDateTime } from '@/modules/booking/booking-model';
import {
  cancelBooking,
  createBookingDispute,
  proposeBookingReschedule,
  reportBookingNoShow,
  respondBookingReschedule,
  withdrawBookingReschedule,
} from '@/modules/booking/booking-service';
import type { BookingDisputeCategory, BookingOperations } from '@/modules/booking/types';

type Dialog = 'cancel' | 'reschedule' | 'no_show' | 'dispute' | null;
const categories = Object.keys(bookingDisputeCategoryLabels) as BookingDisputeCategory[];

export function BookingOperationsPanel({ bookingId, operations, onChanged }: { bookingId: string; operations: BookingOperations; onChanged: () => void }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BookingDisputeCategory>('service_quality');
  const [scheduledAt, setScheduledAt] = useState(() => new Date(Date.now() + 86_400_000));
  const [minimumDate] = useState(() => new Date());
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Only the caller's own cases block a new report; the counterpart's never do.
  const ownCases = operations.my_cases.filter((item) => item.reported_by_me);
  const hasOpenDispute = ownCases.some((item) => item.type === 'dispute' && ['open', 'under_review'].includes(item.status));
  const title = dialog === 'cancel' ? 'Cancelar contratación' : dialog === 'reschedule' ? 'Proponer nueva fecha' : dialog === 'no_show' ? 'Reportar inasistencia' : 'Abrir disputa';
  const valid = dialog === 'cancel' ? reason.trim().length >= 10 && reason.trim().length <= 500
    : dialog === 'reschedule' ? scheduledAt.getTime() > minimumDate.getTime()
      : dialog === 'dispute' ? description.trim().length >= 20 && description.trim().length <= 2000
        : true;

  async function run(operation: () => Promise<void>) {
    setBusy(true); setFailure(null);
    try { await operation(); setDialog(null); setReason(''); setDescription(''); onChanged(); }
    catch (cause) { setFailure(bookingFailureMessage(cause)); }
    finally { setBusy(false); }
  }

  const proposalCopy = useMemo(() => operations.pending_proposal
    ? `${operations.pending_proposal.proposed_by_me ? 'Propusiste' : 'La contraparte propuso'} ${formatBookingDateTime(operations.pending_proposal.proposed_scheduled_at)}`
    : null, [operations.pending_proposal]);

  return (
    <View style={styles.container}>
      {operations.cancellation_reason ? <FeedbackMessage tone="info">Cancelado{operations.cancelled_at ? ` el ${formatBookingDateTime(operations.cancelled_at)}` : ''}. Motivo: {operations.cancellation_reason}</FeedbackMessage> : null}
      {operations.pending_proposal ? (
        <View style={styles.proposal}>
          <Text style={styles.itemTitle}>Reprogramación pendiente</Text><Text style={styles.copy}>{proposalCopy}</Text>
          {operations.pending_proposal.proposed_by_me ? <AppButton label="Retirar propuesta" variant="secondary" loading={busy} onPress={() => void run(() => withdrawBookingReschedule(bookingId))} /> : (
            <View style={styles.actions}><View style={styles.flex}><AppButton label="Rechazar" variant="secondary" loading={busy} onPress={() => void run(() => respondBookingReschedule(bookingId, 'rejected'))} /></View><View style={styles.flex}><AppButton label="Aceptar" loading={busy} onPress={() => void run(() => respondBookingReschedule(bookingId, 'accepted'))} /></View></View>
          )}
        </View>
      ) : null}
      {operations.schedule_history.map((item) => <Text key={item.created_at} style={styles.copy}>Reprogramado: {formatBookingDateTime(item.previous_scheduled_at)} → {formatBookingDateTime(item.new_scheduled_at)}</Text>)}
      {operations.my_cases.map((item) => <View key={item.id} style={styles.caseRow}><Text style={[styles.itemTitle, styles.flex]}>{item.type === 'no_show' ? 'Inasistencia' : 'Disputa'} · {item.reported_by_me ? 'reportada por ti' : 'reportada por la contraparte'}</Text><Text style={styles.status}>{bookingCaseStatusLabels[item.status]}</Text></View>)}
      <View style={styles.buttonList}>
        {operations.can_reschedule && !operations.pending_proposal ? <AppButton label="Proponer otra fecha" variant="secondary" onPress={() => setDialog('reschedule')} /> : null}
        {operations.can_report_no_show && !ownCases.some((item) => item.type === 'no_show') ? <AppButton label="Reportar inasistencia" variant="secondary" onPress={() => setDialog('no_show')} /> : null}
        {operations.can_dispute && !hasOpenDispute ? <AppButton label="Abrir disputa" variant="secondary" onPress={() => setDialog('dispute')} /> : null}
        {operations.can_cancel ? <AppButton label="Cancelar contratación" variant="danger" onPress={() => setDialog('cancel')} /> : null}
      </View>
      <Modal animationType="fade" transparent visible={dialog !== null} onRequestClose={() => !busy && setDialog(null)}>
        <KeyboardAvoidingView behavior="padding" style={styles.backdrop}><View accessibilityViewIsModal style={styles.modal}><ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled" testID="booking-operation-scroll">
          <Text style={styles.title}>{title}</Text>
          {dialog === 'cancel' ? <><Text style={styles.copy}>Explica el motivo a la contraparte. Esta acción es definitiva.</Text><TextInput multiline maxLength={500} placeholder="Motivo de cancelación" value={reason} onChangeText={setReason} style={styles.input} /><Text style={styles.counter}>{reason.trim().length}/500</Text></> : null}
          {dialog === 'reschedule' ? <><Text style={styles.copy}>La fecha actual se mantiene hasta que la contraparte acepte.</Text><View style={styles.actions}><View style={styles.flex}><AppButton label="Elegir fecha" variant="secondary" onPress={() => setPickerMode('date')} /></View><View style={styles.flex}><AppButton label="Elegir hora" variant="secondary" onPress={() => setPickerMode('time')} /></View></View><FeedbackMessage tone="info">Nueva propuesta: {formatBookingDateTime(scheduledAt.toISOString())}</FeedbackMessage></> : null}
          {dialog === 'no_show' ? <FeedbackMessage tone="info">Se abrirá un caso para revisión administrativa. No se aplicará una sanción automática.</FeedbackMessage> : null}
          {dialog === 'dispute' ? <><Text style={styles.copy}>Selecciona el motivo principal.</Text><View style={styles.chips}>{categories.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}><Text style={[styles.chipText, category === item && styles.chipTextActive]}>{bookingDisputeCategoryLabels[item]}</Text></Pressable>)}</View><TextInput multiline maxLength={2000} placeholder="Describe qué ocurrió" value={description} onChangeText={setDescription} style={[styles.input, styles.largeInput]} /><Text style={styles.counter}>{description.trim().length}/2000</Text></> : null}
          {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
          <View style={styles.actions}><View style={styles.flex}><AppButton label="Volver" variant="secondary" disabled={busy} onPress={() => setDialog(null)} /></View><View style={styles.flex}><AppButton label="Confirmar" loading={busy} disabled={!valid} onPress={() => void run(() => dialog === 'cancel' ? cancelBooking(bookingId, reason) : dialog === 'reschedule' ? proposeBookingReschedule(bookingId, scheduledAt) : dialog === 'no_show' ? reportBookingNoShow(bookingId) : createBookingDispute(bookingId, category, description))} /></View></View>
        </ScrollView></View></KeyboardAvoidingView>
      </Modal>
      {pickerMode ? <DateTimePicker value={scheduledAt} mode={pickerMode} minimumDate={minimumDate} onChange={(event: DateTimePickerEvent, value?: Date) => { setPickerMode(null); if (event.type === 'set' && value) setScheduledAt(value); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md }, proposal: { gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  itemTitle: { color: colors.navy, ...typography.bodyStrong }, copy: { color: colors.textSecondary, ...typography.body }, status: { color: colors.primary, ...typography.label },
  caseRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }, buttonList: { gap: spacing.sm }, actions: { flexDirection: 'row', gap: spacing.sm }, flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(7, 22, 40, 0.45)' }, modal: { flexShrink: 1, maxHeight: '90%', overflow: 'hidden', borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, backgroundColor: colors.surface }, modalContent: { gap: spacing.md, padding: spacing.xl }, title: { color: colors.navy, ...typography.title },
  input: { minHeight: 104, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, color: colors.text, backgroundColor: colors.white, textAlignVertical: 'top', ...typography.body }, largeInput: { minHeight: 130 }, counter: { color: colors.textSecondary, textAlign: 'right', ...typography.caption },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.pill, backgroundColor: colors.surface }, chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft }, chipText: { color: colors.text, ...typography.caption }, chipTextActive: { color: colors.primary, fontWeight: '700' },
});
