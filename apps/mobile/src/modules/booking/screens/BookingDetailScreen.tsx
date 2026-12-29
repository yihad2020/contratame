import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { effectiveFontScale, fitFontSize, screenContentWidth } from '@/lib/responsive';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { bookingDirections, DIRECTIONS_FAILED_MESSAGE, openDirections, type JobCoordinate } from '@/modules/booking/booking-directions';
import { bookingFailureMessage } from '@/modules/booking/booking-errors';
import { BookingOperationsPanel } from '@/modules/booking/components/BookingOperationsPanel';
import {
  availableBookingAction,
  bookingHistoryActorLabels,
  bookingStatusLabels,
  formatBookingAmount,
  formatBookingDateTime,
  normalizeBookingId,
} from '@/modules/booking/booking-model';
import { getMyBooking, getMyBookingOperations, transitionBooking } from '@/modules/booking/booking-service';
import { openRebook, useRebookOptions } from '@/modules/booking/rebook';
import type { BookingAction, BookingDetail, BookingOperations, BookingStatus } from '@/modules/booking/types';
import { ReviewCard } from '@/modules/review/components/ReviewCard';
import { ReviewPromptCard } from '@/modules/review/components/ReviewPromptCard';
import { canCreateBookingReview } from '@/modules/review/review-model';
import { getMyBookingReview } from '@/modules/review/review-service';
import type { BookingReview } from '@/modules/review/types';

type DetailState =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; detail: BookingDetail; review: BookingReview | null; operations: BookingOperations };

export function BookingDetailScreen({ bookingIdParam }: { bookingIdParam: string | string[] | undefined }) {
  const bookingId = normalizeBookingId(bookingIdParam);
  const [state, setState] = useState<DetailState>(bookingId ? { kind: 'loading' } : { kind: 'unavailable' });
  const requestRef = useRef(0);

  const load = useCallback(() => {
    if (!bookingId) return;
    const request = ++requestRef.current;
    void Promise.all([getMyBooking(bookingId), getMyBookingReview(bookingId), getMyBookingOperations(bookingId)])
      .then(([detail, review, operations]) => {
        if (request === requestRef.current) setState(detail && operations ? { kind: 'ready', detail, review, operations } : { kind: 'unavailable' });
      })
      .catch((cause) => {
        if (request === requestRef.current) setState({ kind: 'error', message: bookingFailureMessage(cause) });
      });
  }, [bookingId]);

  // On focus, so coming back from the review shows it instead of asking again.
  useFocusEffect(useCallback(() => {
    load();
    return () => { requestRef.current += 1; };
  }, [load]));

  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="requests" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="TRABAJO" title="Detalle de contratación" subtitle="Seguimiento seguro del servicio acordado." />}
    >
      {state.kind === 'loading' ? (
        <View accessibilityRole="progressbar" style={styles.state}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Cargando trabajo…</Text>
        </View>
      ) : null}
      {state.kind === 'unavailable' ? <UnavailableBooking /> : null}
      {state.kind === 'error' ? (
        <View style={styles.state}>
          <ErrorMessage>{state.message}</ErrorMessage>
          <AppButton label="Reintentar" onPress={() => { setState({ kind: 'loading' }); load(); }} />
        </View>
      ) : null}
      {state.kind === 'ready' ? (
        <ReadyBooking detail={state.detail} review={state.review} operations={state.operations} onChanged={load} />
      ) : null}
    </Screen>
  );
}

function UnavailableBooking() {
  return (
    <View style={styles.state}>
      <Text style={styles.title}>Trabajo no disponible</Text>
      <Text style={styles.muted}>No existe o no participas en esta contratación.</Text>
      <AppButton label="Volver a mis trabajos" variant="secondary" onPress={() => router.replace('/(app)/bookings' as never)} />
    </View>
  );
}

function ReadyBooking({ detail, review, operations, onChanged }: { detail: BookingDetail; review: BookingReview | null; operations: BookingOperations; onChanged: () => void }) {
  const counterpart = detail.perspective === 'customer'
    ? detail.worker_display_name
    : detail.customer_display_name;
  const avatarPaths = useContextAvatarPaths('booking', [detail.booking_id]);
  const canRebook = detail.perspective === 'customer' && detail.booking_status === 'completed';
  const directions = bookingDirections(detail);
  const rebook = useRebookOptions('booking', canRebook ? [detail.booking_id] : []).get(detail.booking_id);
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.headingRow}>
          <UserAvatar name={counterpart} path={avatarPaths[detail.booking_id]} size={52} />
          <View style={styles.headingCopy}>
            <Text style={styles.title}>{detail.service_title}</Text>
            <Text style={styles.counterpart}>
              {detail.perspective === 'customer' ? 'Trabajador' : 'Cliente'}: {counterpart}
            </Text>
          </View>
          <StatusBadge label={bookingStatusLabels[detail.booking_status]} tone={statusTone(detail.booking_status)} />
        </View>
        <Text style={styles.price}>{formatBookingAmount(detail.agreed_price_bob)}</Text>
        <Text style={styles.schedule}>Programado: {formatBookingDateTime(detail.scheduled_at)}</Text>
        {rebook ? <AppButton icon="refresh" label="Volver a contratar" onPress={() => openRebook(rebook)} variant="secondary" /> : null}
      </View>

      {canCreateBookingReview(detail.perspective, detail.booking_status, review) ? (
        <ReviewPromptCard bookingId={detail.booking_id} serviceTitle={detail.service_title} workerName={detail.worker_display_name} />
      ) : null}

      <DetailSection title="Trabajo acordado">
        <DetailRow label="Descripción de la solicitud" value={detail.job_description} />
        <DetailRow label="Zona" value={detail.job_area_label} />
        <DetailRow label="Dirección exacta privada" value={detail.address_text ?? 'No indicada'} />
        <DetailRow label="Ubicación exacta" value="Compartida de forma privada entre los participantes" />
        {directions ? <DirectionsAction coordinate={directions} /> : null}
      </DetailSection>

      <DetailSection title="Estado del servicio">
        <BookingProgress status={detail.booking_status} />
        <DetailRow label="Inicio real" value={detail.started_at ? formatBookingDateTime(detail.started_at) : 'Pendiente'} />
        <DetailRow label="Finalización solicitada" value={detail.completion_requested_at ? formatBookingDateTime(detail.completion_requested_at) : 'Pendiente'} />
        <DetailRow label="Finalización confirmada" value={detail.completed_at ? formatBookingDateTime(detail.completed_at) : 'Pendiente'} />
        <LifecycleAction detail={detail} onChanged={onChanged} />
      </DetailSection>

      <DetailSection title="Historial">
        {detail.status_history.map((item, index) => (
          <View key={`${item.created_at}-${index}`} style={styles.historyItem}>
            <View style={styles.historyMarker} />
            <View style={styles.historyCopy}>
              <Text style={styles.historyTitle}>{bookingStatusLabels[item.new_status]}</Text>
              <Text style={styles.meta}>{bookingHistoryActorLabels[item.changed_by_role]} · {formatBookingDateTime(item.created_at)}</Text>
            </View>
          </View>
        ))}
      </DetailSection>

      <DetailSection title="Cambios e incidentes">
        <BookingOperationsPanel bookingId={detail.booking_id} operations={operations} onChanged={onChanged} />
      </DetailSection>

      <DetailSection title="Conversación">
        <Text style={styles.value}>Consulta la coordinación vinculada a esta solicitud sin salir del trabajo contratado.</Text>
        <AppButton
          label="Abrir chat"
          icon="chat"
          onPress={() => router.push({
            pathname: '/(app)/chat/request/[requestId]',
            params: { requestId: detail.service_request_id },
          } as never)}
        />
      </DetailSection>

      {review ? (
        <DetailSection title="Reseña del servicio">
          <ReviewCard review={review} variant={detail.perspective === 'customer' ? 'own' : 'participant'} />
          <FeedbackMessage tone="info">La reseña enviada es de solo lectura.</FeedbackMessage>
        </DetailSection>
      ) : null}
      <AppButton
        icon="report"
        label="Reportar esta contratación"
        variant="ghost"
        onPress={() => router.push({ pathname: '/(app)/booking/[bookingId]/report', params: { bookingId: detail.booking_id } } as never)}
      />
    </>
  );
}

const lifecycle: BookingStatus[] = ['scheduled', 'in_progress', 'completion_pending', 'completed'];

function BookingProgress({ status }: { status: BookingStatus }) {
  const { width, fontScale } = useWindowDimensions();
  const labelSize = fitFontSize(lifecycle.map((step) => bookingStatusLabels[step]), screenContentWidth(width) / lifecycle.length - 4, { max: 11 * effectiveFontScale(fontScale) });
  if (status === 'cancelled') return <FeedbackMessage tone="info">Esta contratación fue cancelada.</FeedbackMessage>;
  const currentIndex = lifecycle.indexOf(status);
  return (
    <View accessibilityLabel={`Progreso: ${bookingStatusLabels[status]}`} style={styles.progress}>
      {lifecycle.map((step, index) => {
        const reached = index <= currentIndex;
        return (
          <View key={step} style={styles.progressItem}>
            <View style={styles.progressRail}>
              <View style={[styles.progressMarker, reached && styles.progressMarkerReached]}>
                {reached ? <AppIcon name="check" color={colors.white} size={14} /> : <Text allowFontScaling={false} style={styles.progressNumber}>{index + 1}</Text>}
              </View>
              {index < lifecycle.length - 1 ? <View style={[styles.progressLine, index < currentIndex && styles.progressLineReached]} /> : null}
            </View>
            <Text allowFontScaling={false} style={[styles.progressLabel, { fontSize: labelSize }, reached && styles.progressLabelReached]}>{bookingStatusLabels[step]}</Text>
          </View>
        );
      })}
    </View>
  );
}

function LifecycleAction({ detail, onChanged }: { detail: BookingDetail; onChanged: () => void }) {
  const action = availableBookingAction(detail.perspective, detail.booking_status);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const submittingRef = useRef(false);

  if (!action) {
    const message = detail.booking_status === 'completed'
      ? 'El trabajo fue confirmado como completado. El historial permanece disponible en modo de solo lectura.'
      : detail.booking_status === 'cancelled'
        ? 'Esta contratación está cancelada y no admite acciones del ciclo principal.'
        : 'La siguiente acción corresponde al otro participante.';
    return <FeedbackMessage tone={detail.booking_status === 'completed' ? 'success' : 'info'}>{message}</FeedbackMessage>;
  }

  async function submit(currentAction: BookingAction) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await transitionBooking(detail.booking_id, currentAction);
      onChanged();
    } catch (cause) {
      setFailure(bookingFailureMessage(cause));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.action}>
      <FeedbackMessage tone="info">{actionHelp(action)}</FeedbackMessage>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <AppButton label={actionLabel(action)} icon="check" loading={submitting} onPress={() => void submit(action)} />
    </View>
  );
}

function DirectionsAction({ coordinate }: { coordinate: JobCoordinate }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.action}>
      <AppButton
        icon="location"
        label="Cómo llegar"
        onPress={() => { setFailed(false); void openDirections(coordinate).then((opened) => setFailed(!opened)); }}
        variant="secondary"
      />
      {failed ? <ErrorMessage>{DIRECTIONS_FAILED_MESSAGE}</ErrorMessage> : null}
    </View>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}

function actionLabel(action: BookingAction) {
  if (action === 'start') return 'Iniciar trabajo';
  if (action === 'request_completion') return 'Marcar trabajo como finalizado';
  return 'Confirmar finalización';
}

function actionHelp(action: BookingAction) {
  if (action === 'start') return 'Confirma cuando hayas comenzado el trabajo acordado.';
  if (action === 'request_completion') return 'El cliente recibirá una solicitud para confirmar la finalización.';
  return 'Confirma únicamente cuando el trabajo acordado esté finalizado.';
}

function statusTone(status: BookingStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'completed') return 'success';
  if (status === 'cancelled') return 'danger';
  if (status === 'in_progress' || status === 'completion_pending') return 'info';
  return 'warning';
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  state: { minHeight: 260, gap: spacing.md, justifyContent: 'center', padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  muted: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  hero: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingBottom: spacing.lg, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.transparent },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headingCopy: { flex: 1, gap: spacing.xs },
  title: { color: colors.navy, ...typography.title },
  counterpart: { color: colors.primary, ...typography.label },
  price: { color: colors.success, ...typography.title },
  schedule: { color: colors.text, ...typography.bodyStrong },
  section: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 2, borderTopColor: colors.ink, backgroundColor: colors.transparent },
  sectionTitle: { color: colors.navy, ...typography.section },
  row: { gap: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.textSecondary, ...typography.caption },
  value: { color: colors.text, ...typography.bodyStrong },
  action: { gap: spacing.md, paddingTop: spacing.sm },
  progress: { flexDirection: 'row', paddingBottom: spacing.sm },
  progressItem: { flex: 1, alignItems: 'center', gap: spacing.sm },
  progressRail: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  progressMarker: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  progressMarkerReached: { borderColor: colors.primary, backgroundColor: colors.primary },
  progressLine: { flex: 1, height: 2, backgroundColor: colors.border },
  progressLineReached: { backgroundColor: colors.primary },
  progressNumber: { color: colors.textSecondary, ...typography.caption, fontWeight: '700' },
  progressLabel: { minHeight: 36, color: colors.textSecondary, textAlign: 'center', fontSize: 11, lineHeight: 16, fontWeight: '600' },
  progressLabelReached: { color: colors.primary },
  historyItem: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm },
  historyMarker: { width: 10, height: 10, marginTop: 5, borderRadius: radii.pill, backgroundColor: colors.primary },
  historyCopy: { flex: 1, gap: spacing.xs },
  historyTitle: { color: colors.text, ...typography.bodyStrong },
  meta: { color: colors.textSecondary, ...typography.caption },
});
