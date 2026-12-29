import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { ProcessStateScreen } from '@/components/ui/ProcessStateScreen';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { OnboardingScaffold } from '@/modules/worker/components/OnboardingScaffold';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { workerSteps, type WorkerStepNumber } from '@/modules/worker/onboarding-steps';
import { pricingLabels } from '@/modules/worker/types';
import { isWorkerConnectionFailure, workerFailureMessage } from '@/modules/worker/worker-errors';
import { canSubmitWorkerDraft, getCompletionSections } from '@/modules/worker/validation';
import { getOwnWorkerProfile, submitWorkerProfileForApproval } from '@/modules/worker/worker-service';

/**
 * RF-018 / RF-019. IMP-046 redesign: «Revisa antes de enviar» groups the real
 * draft by section with «Editar», lists what is missing, asks for a short
 * confirmation and shows a process screen only while the RPC is running.
 */
export function ReviewStep() {
  const { draft, reload } = useWorkerOnboarding();
  const [failure, setFailure] = useState<{ message: string; connection: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const submittingRef = useRef(false);
  if (!draft) return null;
  const sections = getCompletionSections(draft);
  const canSubmit = canSubmitWorkerDraft(draft);
  const missing = sections.filter((section) => !section.optional && !section.complete);

  function requestSubmit() {
    if (!canSubmit) { setFailure({ message: 'Completa las secciones obligatorias indicadas antes de enviar.', connection: false }); return; }
    setFailure(null);
    setConfirming(true);
  }

  async function submit() {
    setConfirming(false);
    if (submittingRef.current) return;
    if (!canSubmit) { setFailure({ message: 'Completa las secciones obligatorias indicadas antes de enviar.', connection: false }); return; }
    submittingRef.current = true; setSubmitting(true); setFailure(null);
    try {
      await submitWorkerProfileForApproval();
      await reload();
      router.replace('/(app)/worker-onboarding/status?sent=1' as never);
    } catch (cause) {
      const message = workerFailureMessage(cause, 'No se pudo enviar el perfil. Revisa los datos e inténtalo de nuevo.', 'submit worker');
      try {
        const current = await getOwnWorkerProfile();
        if (current?.approval_status === 'pending_approval') {
          try { await reload(); } catch { /* The route displays the provider's retryable error. */ }
          router.replace('/(app)/worker-onboarding/status' as never);
          return;
        }
      } catch (verificationError) {
        workerFailureMessage(verificationError, '', 'verify submission status');
      }
      setFailure({ message, connection: isWorkerConnectionFailure(cause) });
    } finally { submittingRef.current = false; setSubmitting(false); }
  }

  const summaries: Record<string, string[]> = {
    profile: [
      draft.worker.bio ? draft.worker.bio : '',
      draft.worker.years_experience !== null ? `${draft.worker.years_experience} años de experiencia` : '',
    ].filter(Boolean),
    services: draft.services.filter((service) => service.active).map((service) => `${service.title} · ${pricingLabels[service.pricing_type]}${service.price_bob === null ? '' : ` · Bs ${service.price_bob}`}`),
    location: draft.location ? [`${draft.location.public_area_label}, ${draft.location.city}`, 'Dirección exacta privada'] : [],
    availability: [],
    portfolio: [],
  };

  return (
    <OnboardingScaffold
      step={6}
      title={workerSteps[6].title}
      description={workerSteps[6].purpose}
      onNext={requestSubmit}
      nextLabel="Enviar a revisión"
      nextLoading={submitting}
    >
      {!canSubmit ? (
        <InlineFeedbackBanner
          items={missing.map((section) => `${workerSteps[section.step as WorkerStepNumber].title}: ${section.detail}`)}
          message="Toca «Editar» en cada sección pendiente para completarla."
          testID="missing-sections"
          title={missing.length === 1 ? 'Falta 1 sección obligatoria' : `Faltan ${missing.length} secciones obligatorias`}
          tone="danger"
        />
      ) : null}
      <View style={styles.sections}>
        {sections.map((section) => {
          const meta = workerSteps[section.step as WorkerStepNumber];
          const lines = section.complete ? summaries[section.key] ?? [] : [];
          return (
            <View key={section.key} style={[styles.section, !section.complete && styles.sectionMissing]} testID={`review-section-${section.key}`}>
              <View style={[styles.icon, section.complete ? styles.completeIcon : styles.incompleteIcon]}>
                <AppIcon name={section.complete ? meta.icon : 'error'} size={sizing.iconSm} color={section.complete ? colors.success : colors.danger} />
              </View>
              <View style={styles.copy}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{meta.title}</Text>
                  <Text style={[styles.state, section.complete ? styles.stateDone : styles.stateMissing]}>
                    {section.optional ? 'Opcional' : section.complete ? 'Completo' : 'Falta'}
                  </Text>
                </View>
                {lines.map((line) => <Text key={line} numberOfLines={2} style={styles.line}>{line}</Text>)}
                <Text style={[styles.detail, !section.complete && styles.detailMissing]}>{section.detail}</Text>
              </View>
              <Pressable
                accessibilityLabel={`Editar ${meta.title}`}
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => router.push(`/(app)/worker-onboarding/step/${section.step}` as never)}
                style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}
              >
                <Text style={styles.editLabel}>Editar</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <InlineFeedbackBanner
        message="Un administrador revisa tu perfil laboral sin costo. Solo después de la aprobación puede aparecer públicamente."
        testID="free-verification-note"
        title="La verificación es gratuita"
        tone="success"
      />
      {failure ? (
        <InlineFeedbackBanner
          action={failure.connection ? { label: 'Reintentar', loading: submitting, onPress: () => void submit() } : undefined}
          message={failure.message}
          title={failure.connection ? 'No pudimos conectar' : 'No se pudo enviar'}
          tone="danger"
        />
      ) : null}
      <ConfirmationDialog
        cancelLabel="Seguir revisando"
        confirmLabel="Enviar a revisión"
        icon="send"
        message="Mientras un administrador lo revisa, tu información laboral quedará en solo lectura. Te avisaremos el resultado."
        onCancel={() => setConfirming(false)}
        onConfirm={() => void submit()}
        testID="submit-confirmation-dialog"
        title="¿Enviar a revisión?"
        visible={confirming}
      />
      <ProcessStateScreen message="Estamos registrando tu solicitud de revisión." title="Enviando tu perfil" visible={submitting} />
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.sm },
  section: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  sectionMissing: { borderColor: colors.danger },
  icon: { width: 36, height: 36, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  completeIcon: { backgroundColor: colors.successSoft },
  incompleteIcon: { backgroundColor: colors.dangerSoft },
  copy: { flex: 1, gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  title: { color: colors.text, ...typography.bodyStrong },
  state: { ...typography.caption, fontWeight: '700' },
  stateDone: { color: colors.success },
  stateMissing: { color: colors.danger },
  line: { color: colors.text, ...typography.caption },
  detail: { color: colors.textSecondary, ...typography.caption },
  detailMissing: { color: colors.danger },
  edit: { minWidth: sizing.touchTarget, minHeight: sizing.touchTarget, marginTop: -spacing.sm, marginRight: -spacing.xs, paddingHorizontal: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  editPressed: { backgroundColor: colors.primarySoft },
  editLabel: { color: colors.primary, ...typography.label },
});
