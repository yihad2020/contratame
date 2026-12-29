import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, spacing, typography } from '@/constants/theme';
import type { WorkerApprovalStatus } from '@/modules/worker/types';

type StepState = 'done' | 'current' | 'upcoming' | 'attention';

export type TimelineStep = { key: string; title: string; detail: string; state: StepState };

/** IMP-046: Enviado → En revisión → Decisión, derived only from the real approval_status. */
export function reviewTimelineSteps(status: WorkerApprovalStatus): TimelineStep[] {
  const decided = status === 'approved' || status === 'rejected';
  return [
    { key: 'sent', title: 'Enviado', detail: 'Recibimos tu perfil laboral.', state: 'done' },
    {
      key: 'review',
      title: 'En revisión',
      detail: decided ? 'Un administrador revisó tu información.' : 'Un administrador revisa tu información.',
      state: decided ? 'done' : 'current',
    },
    {
      key: 'decision',
      title: 'Decisión',
      detail: status === 'approved'
        ? 'Aprobado: trabajador verificado.'
        : status === 'rejected'
          ? 'Requiere correcciones antes de publicarse.'
          : 'Aprobación o pedido de correcciones. Te avisaremos en Notificaciones.',
      state: status === 'approved' ? 'done' : status === 'rejected' ? 'attention' : 'upcoming',
    },
  ];
}

export function ReviewTimeline({ status }: { status: WorkerApprovalStatus }) {
  const steps = reviewTimelineSteps(status);
  return (
    <View accessibilityLabel="Estado de la revisión" style={styles.root} testID="review-timeline">
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        return (
          <View
            accessible
            accessibilityLabel={`${step.title}: ${step.state === 'done' ? 'completado' : step.state === 'current' ? 'en curso' : step.state === 'attention' ? 'requiere atención' : 'pendiente'}. ${step.detail}`}
            key={step.key}
            style={styles.row}
          >
            <View style={styles.rail}>
              <View style={[styles.marker, markerStyles[step.state]]}>
                {step.state === 'done' ? <AppIcon color={colors.white} name="check" size={14} /> : null}
                {step.state === 'attention' ? <AppIcon color={colors.white} name="error" size={14} /> : null}
                {step.state === 'current' ? <AppIcon color={colors.warning} name="time" size={14} /> : null}
              </View>
              {!last ? <View style={[styles.connector, step.state === 'done' && styles.connectorDone]} /> : null}
            </View>
            <View style={[styles.copy, step.state === 'current' && styles.currentCopy, !last && styles.copySpacing]}>
              <Text style={[styles.title, step.state === 'upcoming' && styles.muted]}>{step.title}</Text>
              <Text style={styles.detail}>{step.detail}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const MARKER = 24;

const markerStyles = StyleSheet.create({
  done: { backgroundColor: colors.green, borderColor: colors.green },
  current: { backgroundColor: colors.warningSoft, borderColor: colors.ochre },
  upcoming: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  attention: { backgroundColor: colors.danger, borderColor: colors.danger },
});

const styles = StyleSheet.create({
  root: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  rail: { width: MARKER, alignItems: 'center' },
  marker: { width: MARKER, height: MARKER, borderRadius: radii.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  connector: { flex: 1, width: 2, minHeight: spacing.lg, backgroundColor: colors.border },
  connectorDone: { backgroundColor: colors.green },
  copy: { flex: 1, gap: spacing.xxs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radii.sm },
  copySpacing: { marginBottom: spacing.md },
  currentCopy: { backgroundColor: colors.warningSoft },
  title: { color: colors.text, ...typography.bodyStrong },
  muted: { color: colors.textSecondary },
  detail: { color: colors.textSecondary, ...typography.caption },
});
