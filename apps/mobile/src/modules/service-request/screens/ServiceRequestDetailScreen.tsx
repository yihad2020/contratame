import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { QuotePanel } from '@/modules/quote/components/QuotePanel';
import { ServiceRequestProgress } from '@/modules/service-request/components/ServiceRequestProgress';
import { serviceRequestFailureMessage } from '@/modules/service-request/service-request-errors';
import {
  canCancelServiceRequest,
  formatRequestDate,
  normalizeServiceRequestId,
  serviceRequestStatusLabels,
} from '@/modules/service-request/service-request-model';
import { subscribeToRequestChanges } from '@/modules/service-request/service-request-realtime';
import { cancelMyServiceRequest, getMyServiceRequest } from '@/modules/service-request/service-request-service';
import type { ServiceRequestDetail, ServiceRequestStatus } from '@/modules/service-request/types';

type DetailState =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; detail: ServiceRequestDetail };

export function ServiceRequestDetailScreen({ requestIdParam }: { requestIdParam: string | string[] | undefined }) {
  const requestId = normalizeServiceRequestId(requestIdParam);
  const [state, setState] = useState<DetailState>(requestId ? { kind: 'loading' } : { kind: 'unavailable' });
  const [quotesRevision, setQuotesRevision] = useState(0);
  const loadRef = useRef(0);
  const profileId = useAuth().user?.id ?? null;

  const refresh = useCallback(() => {
    if (!requestId) return;
    const load = ++loadRef.current;
    setQuotesRevision((value) => value + 1);
    void getMyServiceRequest(requestId)
      .then((detail) => {
        if (load === loadRef.current) setState(detail ? { kind: 'ready', detail } : { kind: 'unavailable' });
      })
      .catch((cause) => {
        if (load !== loadRef.current) return;
        // A failed background refresh keeps the request already on screen.
        setState((current) => current.kind === 'ready' ? current : { kind: 'error', message: serviceRequestFailureMessage(cause) });
      });
  }, [requestId]);

  // IMP-073: reload on focus and stay live only while the screen is focused.
  useFocusEffect(useCallback(() => {
    refresh();
    const unsubscribe = requestId && profileId ? subscribeToRequestChanges(profileId, requestId, refresh) : null;
    const appState = AppState.addEventListener('change', (next) => { if (next === 'active') refresh(); });
    return () => {
      loadRef.current += 1;
      unsubscribe?.();
      appState.remove();
    };
  }, [profileId, refresh, requestId]));

  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="requests" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="SOLICITUD" title="Detalle" subtitle="Información vigente de la solicitud directa." />}
    >
      {state.kind === 'loading' ? <View accessibilityRole="progressbar" style={styles.state}><ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Cargando solicitud…</Text></View> : null}
      {state.kind === 'unavailable' ? <UnavailableDetail /> : null}
      {state.kind === 'error' ? <View style={styles.state}><ErrorMessage>{state.message}</ErrorMessage><AppButton label="Reintentar" onPress={() => { setState({ kind: 'loading' }); refresh(); }} /></View> : null}
      {state.kind === 'ready' ? (
        <ReadyDetail key={state.detail.request_id} detail={state.detail} onRequestChanged={refresh} quotesRevision={quotesRevision} />
      ) : null}
    </Screen>
  );
}

function UnavailableDetail() {
  return (
    <View style={styles.state}>
      <Text style={styles.title}>Solicitud no disponible</Text>
      <Text style={styles.muted}>No existe o no participas en esta solicitud.</Text>
      <AppButton label="Volver a Solicitudes" variant="secondary" onPress={() => router.replace('/(app)/requests' as never)} />
    </View>
  );
}

function ReadyDetail({ detail, onRequestChanged, quotesRevision }: { detail: ServiceRequestDetail; onRequestChanged: () => void; quotesRevision: number }) {
  const counterpart = detail.perspective === 'customer' ? detail.worker_display_name : detail.customer_display_name;
  const avatarPaths = useContextAvatarPaths('request', [detail.request_id]);
  const [confirmCancellation, setConfirmCancellation] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancellationFailure, setCancellationFailure] = useState<string | null>(null);
  const cancellable = canCancelServiceRequest(detail);

  async function cancelRequest() {
    if (cancelling) return;
    setCancelling(true);
    setCancellationFailure(null);
    try {
      await cancelMyServiceRequest(detail.request_id);
      setConfirmCancellation(false);
      onRequestChanged();
    } catch (cause) {
      setCancellationFailure(serviceRequestFailureMessage(cause));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <UserAvatar name={counterpart} path={avatarPaths[detail.request_id]} size={52} />
          <View style={styles.heroCopy}>
            <Text style={styles.title}>{detail.service_title}</Text>
            <Text style={styles.counterpart}>{detail.perspective === 'customer' ? 'Trabajador' : 'Cliente'}: {counterpart}</Text>
          </View>
          <StatusBadge label={serviceRequestStatusLabels[detail.status]} tone={statusTone(detail.status)} />
        </View>
        <Text style={styles.timestamp}>Creada {new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(detail.created_at))}</Text>
      </View>

      <DetailSection title="Trabajo">
        <DetailRow label="Descripción" value={detail.description} />
        <DetailRow label="Fecha preferida" value={formatRequestDate(detail.preferred_date)} />
        <DetailRow label="Hora preferida" value={detail.preferred_time ?? 'Por acordar'} />
        <DetailRow label="Presupuesto de referencia" value={detail.budget_reference_bob === null ? 'No indicado' : `Bs ${detail.budget_reference_bob}`} />
      </DetailSection>

      <DetailSection title="Ubicación">
        <DetailRow label="Zona del trabajo" value={detail.job_area_label} />
        {detail.perspective === 'customer' || (detail.exact_latitude !== null && detail.exact_longitude !== null) ? (
          <>
            <DetailRow label="Dirección exacta privada" value={detail.address_text ?? 'No indicada'} />
            <DetailRow label="Ubicación exacta" value={detail.exact_latitude !== null && detail.exact_longitude !== null
              ? 'Guardada de forma privada para esta solicitud'
              : 'No disponible'} />
          </>
        ) : (
          <FeedbackMessage tone="info">Antes de una contratación puedes ver la zona general, pero no la dirección ni las coordenadas exactas.</FeedbackMessage>
        )}
      </DetailSection>

      <DetailSection title="Avance de la solicitud">
        <ServiceRequestProgress perspective={detail.perspective} status={detail.status} />
      </DetailSection>

      {detail.booking_id ? (
        <DetailSection title="Trabajo contratado">
          <FeedbackMessage tone="success">La cotización fue aceptada y esta solicitud ya tiene un trabajo programado.</FeedbackMessage>
          <AppButton
            label="Ver trabajo"
            icon="briefcase"
            onPress={() => router.push({ pathname: '/(app)/booking/[bookingId]', params: { bookingId: detail.booking_id } } as never)}
          />
        </DetailSection>
      ) : null}

      <DetailSection title="Propuesta y contratación">
        <QuotePanel detail={detail} onRequestChanged={onRequestChanged} revision={quotesRevision} />
      </DetailSection>

      {cancellable ? (
        <DetailSection title="Administrar solicitud">
          <Text style={styles.value}>Puedes cancelarla mientras no exista un trabajo contratado. El trabajador será notificado.</Text>
          {cancellationFailure ? <ErrorMessage>{cancellationFailure}</ErrorMessage> : null}
          <AppButton label="Cancelar solicitud" variant="danger" icon="close" onPress={() => setConfirmCancellation(true)} />
        </DetailSection>
      ) : null}

      <DetailSection title="Conversación">
        <Text style={styles.value}>Coordina este servicio únicamente con la persona participante de la solicitud.</Text>
        <AppButton
          label="Abrir chat"
          icon="chat"
          onPress={() => router.push({ pathname: '/(app)/chat/request/[requestId]', params: { requestId: detail.request_id } } as never)}
        />
      </DetailSection>
      <ConfirmationDialog
        busy={cancelling}
        cancelLabel="Conservar solicitud"
        confirmLabel="Sí, cancelar"
        icon="error"
        message="La solicitud quedará cancelada, la cotización vigente ya no podrá aceptarse y el chat se conservará como historial."
        onCancel={() => { setCancellationFailure(null); setConfirmCancellation(false); }}
        onConfirm={() => void cancelRequest()}
        testID="cancel-service-request-dialog"
        title="¿Cancelar esta solicitud?"
        tone="danger"
        visible={confirmCancellation}
      />
    </>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}

function statusTone(status: ServiceRequestStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'pending') return 'warning';
  if (status === 'quoted') return 'info';
  if (status === 'accepted') return 'success';
  return 'danger';
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  state: { minHeight: 240, gap: spacing.md, justifyContent: 'center', padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  title: { color: colors.navy, ...typography.title },
  muted: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
  hero: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingBottom: spacing.lg, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.transparent },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  heroCopy: { flex: 1, gap: spacing.xs },
  counterpart: { color: colors.primary, ...typography.label },
  timestamp: { color: colors.textSecondary, ...typography.caption },
  section: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 2, borderTopColor: colors.ink, backgroundColor: colors.transparent },
  sectionTitle: { color: colors.navy, ...typography.section },
  row: { minHeight: sizing.touchTarget, gap: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  label: { color: colors.textSecondary, ...typography.caption },
  value: { color: colors.text, ...typography.bodyStrong },
});
