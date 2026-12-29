import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, spacing, typography } from '@/constants/theme';

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function StatusBadge({ label, tone = 'success' }: { label: string; tone?: BadgeTone }) {
  const stylesByTone: Record<BadgeTone, { background: object; dot: object; text: object }> = {
    success: { background: styles.successBackground, dot: styles.successDot, text: styles.successText },
    warning: { background: styles.warningBackground, dot: styles.warningDot, text: styles.warningText },
    danger: { background: styles.dangerBackground, dot: styles.dangerDot, text: styles.dangerText },
    info: { background: styles.infoBackground, dot: styles.infoDot, text: styles.infoText },
    neutral: { background: styles.neutralBackground, dot: styles.neutralDot, text: styles.neutralText },
  };
  const current = stylesByTone[tone];

  return (
    <View style={[styles.badge, current.background]}>
      <View style={[styles.dot, current.dot]} />
      <Text style={[styles.label, current.text]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill },
  dot: { width: 6, height: 6, borderRadius: radii.pill },
  label: { flexShrink: 1, ...typography.caption, fontWeight: '700' },
  successBackground: { backgroundColor: colors.successSoft },
  successDot: { backgroundColor: colors.success },
  successText: { color: colors.success },
  warningBackground: { backgroundColor: colors.warningSoft },
  warningDot: { backgroundColor: colors.warning },
  warningText: { color: colors.warning },
  dangerBackground: { backgroundColor: colors.dangerSoft },
  dangerDot: { backgroundColor: colors.danger },
  dangerText: { color: colors.danger },
  infoBackground: { backgroundColor: colors.infoSoft },
  infoDot: { backgroundColor: colors.info },
  infoText: { color: colors.info },
  neutralBackground: { backgroundColor: colors.surfaceMuted },
  neutralDot: { backgroundColor: colors.textSecondary },
  neutralText: { color: colors.textSecondary },
});
