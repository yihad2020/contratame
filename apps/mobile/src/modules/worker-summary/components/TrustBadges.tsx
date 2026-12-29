import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { WORKER_VERIFIED_LABEL } from '@/modules/verification/verification-model';
import { getTrustBadges, type TrustBadgeKey } from '@/modules/worker-summary/worker-summary-model';

const look: Record<TrustBadgeKey, { icon: AppIconName; tint: string; background: string }> = {
  verified: { icon: 'certification', tint: colors.success, background: colors.successSoft },
  top_rated: { icon: 'star', tint: colors.ochreInk, background: colors.ochreSoft },
  completed_jobs: { icon: 'check', tint: colors.primaryPressed, background: colors.primarySoft },
};

export function TrustBadges({ isVerified, averageRating = null, reviewCount = 0, completedBookingCount = 0, max }: {
  isVerified: boolean;
  averageRating?: number | null;
  reviewCount?: number;
  completedBookingCount?: number;
  /** Cards show at most two so the badges stay readable. */
  max?: number;
}) {
  const badges = getTrustBadges({ isVerified, averageRating, reviewCount, completedBookingCount }, WORKER_VERIFIED_LABEL).slice(0, max);
  if (badges.length === 0) return null;
  return (
    <View style={styles.row}>
      {badges.map((badge) => (
        <View key={badge.key} style={[styles.badge, { backgroundColor: look[badge.key].background }]}>
          <AppIcon name={look[badge.key].icon} color={look[badge.key].tint} size={14} />
          <Text style={[styles.label, { color: look[badge.key].tint }]}>{badge.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.pill },
  label: { flexShrink: 1, ...typography.caption, fontWeight: '700' },
});
