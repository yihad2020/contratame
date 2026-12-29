import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, spacing, typography } from '@/constants/theme';

type StepProgressProps = {
  /** 1-based current step. */
  current: number;
  total: number;
  /** Optional name of the current step, announced to screen readers. */
  stepTitle?: string;
  /** `dots`: numbered dots joined by a line. `segments`: thin segmented bar. */
  variant?: 'dots' | 'segments';
  /** Shown above the indicator. Defaults to «Paso X de N». */
  label?: string;
  /** Marks every step as done (e.g. the "Cuenta creada" screen). */
  complete?: boolean;
  /** Hides the visible text when the screen header already says «Paso X de N». */
  hideLabel?: boolean;
};

/**
 * IMP-046: discreet step indicator. It reports the real position in the flow,
 * never a percentage or simulated progress.
 */
export function StepProgress({ current, total, stepTitle, variant = 'segments', label, complete = false, hideLabel = false }: StepProgressProps) {
  const text = label ?? `Paso ${current} de ${total}`;
  const a11y = stepTitle ? `${text}: ${stepTitle}` : text;
  const steps = Array.from({ length: total }, (_, index) => index + 1);

  return (
    <View
      accessible
      accessibilityLabel={a11y}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: total, now: complete ? total : current }}
      style={styles.root}
      testID="step-progress"
    >
      {variant === 'dots' ? (
        <View style={styles.dotsRow}>
          {steps.map((step) => {
            const done = complete || step < current;
            const active = !complete && step === current;
            return (
              <Fragment key={step}>
                {step > 1 ? <View style={[styles.line, (done || active) && styles.lineDone]} /> : null}
                <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                  {done ? <AppIcon name="check" color={colors.white} size={14} /> : (
                    <Text allowFontScaling={false} style={[styles.dotLabel, active && styles.dotLabelActive]}>{step}</Text>
                  )}
                </View>
              </Fragment>
            );
          })}
        </View>
      ) : null}
      {hideLabel ? null : <Text style={styles.label}>{text}</Text>}
      {variant === 'segments' ? (
        <View style={styles.segments}>
          {steps.map((step) => (
            <View key={step} style={[styles.segment, (complete || step < current) && styles.segmentDone, !complete && step === current && styles.segmentActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const DOT = 28;

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  label: { color: colors.textSecondary, ...typography.label },
  dotsRow: { flexDirection: 'row', alignItems: 'center' },
  line: { flex: 1, height: 2, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.green },
  dot: { width: DOT, height: DOT, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  dotDone: { backgroundColor: colors.green, borderColor: colors.green },
  dotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dotLabel: { color: colors.textSecondary, ...typography.caption, fontWeight: '700' },
  dotLabelActive: { color: colors.white },
  segments: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
  segmentDone: { backgroundColor: colors.green },
  segmentActive: { backgroundColor: colors.primary },
});
