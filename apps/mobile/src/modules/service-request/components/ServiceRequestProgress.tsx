import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { getServiceRequestProgress } from '@/modules/service-request/service-request-model';
import type { ServiceRequestPerspective, ServiceRequestStatus } from '@/modules/service-request/types';

export function ServiceRequestProgress({
  perspective,
  status,
}: {
  perspective: ServiceRequestPerspective;
  status: ServiceRequestStatus;
}) {
  const progress = getServiceRequestProgress(status, perspective);

  return (
    <View accessibilityLabel={`Avance de la solicitud: ${progress.message}`} style={styles.container}>
      <FeedbackMessage tone={status === 'accepted' ? 'success' : 'info'}>{progress.message}</FeedbackMessage>
      <View style={styles.steps}>
        {progress.steps.map((step, index) => (
          <View key={step.key} style={styles.step}>
            <View style={styles.rail}>
              <View style={[
                styles.marker,
                step.state === 'complete' && styles.markerComplete,
                step.state === 'current' && styles.markerCurrent,
              ]}>
                {step.state === 'complete' ? (
                  <AppIcon name="check" color={colors.white} size={16} />
                ) : (
                  <Text allowFontScaling={false} style={[styles.stepNumber, step.state === 'current' && styles.stepNumberCurrent]}>
                    {index + 1}
                  </Text>
                )}
              </View>
              {index < progress.steps.length - 1 ? (
                <View style={[
                  styles.connector,
                  progress.steps[index + 1]?.state !== 'upcoming' && styles.connectorReached,
                ]} />
              ) : null}
            </View>
            <View style={styles.copy}>
              <Text style={[styles.label, step.state !== 'upcoming' && styles.labelReached]}>{step.label}</Text>
              <Text style={styles.description}>{step.description}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  steps: { gap: 0 },
  step: { minHeight: 64, flexDirection: 'row', gap: spacing.md },
  rail: { width: 32, alignItems: 'center' },
  marker: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  markerComplete: { borderColor: colors.success, backgroundColor: colors.success },
  markerCurrent: { borderColor: colors.primary, backgroundColor: colors.primary },
  connector: { width: 2, flex: 1, backgroundColor: colors.border },
  connectorReached: { backgroundColor: colors.primary },
  copy: { flex: 1, gap: spacing.xs, paddingBottom: spacing.md },
  label: { color: colors.textSecondary, ...typography.bodyStrong },
  labelReached: { color: colors.navy },
  description: { color: colors.textSecondary, ...typography.caption },
  stepNumber: { color: colors.textSecondary, ...typography.caption, fontWeight: '700' },
  stepNumberCurrent: { color: colors.white },
});
