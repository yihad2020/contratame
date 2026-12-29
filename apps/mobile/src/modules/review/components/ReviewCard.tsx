import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { formatRating, formatReviewDate } from '@/modules/review/review-model';
import type { BookingReview, PublicReview } from '@/modules/review/types';

type Props =
  | { review: PublicReview; variant?: 'public' }
  | { review: BookingReview; variant: 'own' | 'participant' };

export function ReviewCard(props: Props) {
  const { review } = props;
  const identity = 'reviewer_display_name' in review
    ? review.reviewer_display_name
    : props.variant === 'own'
      ? review.is_anonymous ? 'Publicada como «Usuario anónimo»' : 'Publicada con tu nombre'
      : null;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text accessibilityLabel={`${review.rating} de 5 estrellas`} style={styles.stars}>
          {formatRating(review.rating)}
        </Text>
        <Text style={styles.date}>{formatReviewDate(review.created_at)}</Text>
      </View>
      {identity && 'reviewer_display_name' in review ? (
        <View style={styles.reviewer}>
          {review.is_anonymous ? null : (
            <UserAvatar name={review.reviewer_display_name} path={review.reviewer_avatar_path} size={32} testID="review-avatar" />
          )}
          <Text style={styles.identity}>{identity}</Text>
        </View>
      ) : identity ? <Text style={styles.identity}>{identity}</Text> : null}
      <Text style={styles.comment}>{review.comment ?? 'Sin comentario.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.transparent },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  stars: { color: colors.warning, ...typography.bodyStrong },
  date: { color: colors.textSecondary, ...typography.caption },
  reviewer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  identity: { color: colors.navy, ...typography.label },
  comment: { color: colors.text, ...typography.body },
});
