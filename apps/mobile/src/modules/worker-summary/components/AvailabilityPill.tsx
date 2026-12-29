import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { formatScheduleSummary, type WorkerSummary } from '@/modules/worker-summary/worker-summary-model';

/** «Disponible hoy» plus the weekly hours. Renders nothing when the worker published neither. */
export function AvailabilityPill({ summary, showSchedule = true }: {
  summary: Pick<WorkerSummary, 'isAvailableToday' | 'availability'> | null | undefined;
  showSchedule?: boolean;
}) {
  if (!summary) return null;
  const schedule = showSchedule ? formatScheduleSummary(summary.availability) : null;
  const available = summary.isAvailableToday;
  if (available === null && !schedule) return null;
  return (
    <View style={styles.row} testID="availability-pill">
      {available === null ? null : (
        <View style={[styles.pill, available ? styles.pillAvailable : styles.pillUnavailable]}>
          <View style={[styles.dot, { backgroundColor: available ? colors.success : colors.textSecondary }]} />
          <Text style={[styles.label, { color: available ? colors.success : colors.textSecondary }]}>
            {available ? 'Disponible hoy' : 'No disponible hoy'}
          </Text>
        </View>
      )}
      {schedule ? <Text style={styles.schedule}>{schedule}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xs },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill },
  pillAvailable: { backgroundColor: colors.successSoft },
  pillUnavailable: { backgroundColor: colors.surfaceMuted },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
  label: { ...typography.caption, fontWeight: '700' },
  schedule: { flexShrink: 1, color: colors.textSecondary, ...typography.caption },
});
