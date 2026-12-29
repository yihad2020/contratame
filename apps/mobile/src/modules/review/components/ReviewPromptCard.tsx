import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { IconButton } from '@/components/ui/IconButton';
import { cardSurface } from '@/components/ui/ListCard';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

function openReview(bookingId: string, rating?: number) {
  router.push({
    pathname: '/(app)/booking/[bookingId]/review',
    params: { bookingId, ...(rating ? { rating: String(rating) } : {}) },
  } as never);
}

/** Invites the customer to review a completed job. A star opens the review with that rating chosen. */
export function ReviewPromptCard({ bookingId, serviceTitle, workerName, onDismiss }: {
  bookingId: string;
  serviceTitle: string;
  workerName: string;
  onDismiss?: () => void;
}) {
  return (
    <View style={styles.card} testID="review-prompt">
      <View style={styles.header}>
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={styles.title}>¿Cómo te fue con {workerName}?</Text>
          <Text style={styles.service}>{serviceTitle}</Text>
        </View>
        {onDismiss ? <IconButton accessibilityLabel="Ahora no" icon="close" onPress={onDismiss} tone="neutral" /> : null}
      </View>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((rating) => (
          <Pressable
            accessibilityLabel={`Calificar con ${rating} estrella${rating === 1 ? '' : 's'}`}
            accessibilityRole="button"
            key={rating}
            onPress={() => openReview(bookingId, rating)}
            style={({ pressed }) => [styles.star, pressed && styles.pressed]}
          >
            <AppIcon name="starOutline" color={colors.ochre} size={32} />
          </Pressable>
        ))}
      </View>
      <AppButton label="Calificar servicio" onPress={() => openReview(bookingId)} variant="secondary" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, ...cardSurface },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.navy, ...typography.section },
  service: { color: colors.textSecondary, ...typography.body },
  stars: { flexDirection: 'row', justifyContent: 'center' },
  star: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  pressed: { backgroundColor: colors.ochreSoft },
});
