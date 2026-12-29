import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { FormField } from '@/components/ui/FormField';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useContextAvatarPaths } from '@/modules/avatar/use-context-avatars';
import { useAuth } from '@/modules/auth/auth-context';
import { formatBookingAmount, formatBookingDateTime, normalizeBookingId } from '@/modules/booking/booking-model';
import { getMyBooking } from '@/modules/booking/booking-service';
import type { BookingDetail } from '@/modules/booking/types';
import { ReviewCard } from '@/modules/review/components/ReviewCard';
import { normalizeRatingParam } from '@/modules/review/pending-review';
import { reviewFailureMessage } from '@/modules/review/review-errors';
import { canCreateBookingReview, reviewIdentityOptions, validateReviewDraft } from '@/modules/review/review-model';
import { createBookingReview, getMyBookingReview } from '@/modules/review/review-service';
import type { BookingReview, ReviewIdentity } from '@/modules/review/types';

type State =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; booking: BookingDetail; review: BookingReview | null };

export function BookingReviewScreen({ bookingIdParam, ratingParam }: {
  bookingIdParam: string | string[] | undefined;
  /** Star already tapped in the review prompt; it can still be changed here. */
  ratingParam?: string | string[];
}) {
  const bookingId = normalizeBookingId(bookingIdParam);
  const { profile } = useAuth();
  const avatarPaths = useContextAvatarPaths('booking', bookingId ? [bookingId] : []);
  const [state, setState] = useState<State>(bookingId ? { kind: 'loading' } : { kind: 'unavailable' });
  const [rating, setRating] = useState<number | null>(() => normalizeRatingParam(ratingParam));
  const [comment, setComment] = useState('');
  const [identity, setIdentity] = useState<ReviewIdentity>('named');
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!bookingId) return;
    let current = true;
    void Promise.all([getMyBooking(bookingId), getMyBookingReview(bookingId)])
      .then(([booking, review]) => {
        if (current) setState(booking ? { kind: 'ready', booking, review } : { kind: 'unavailable' });
      })
      .catch((cause) => {
        if (current) setState({ kind: 'error', message: reviewFailureMessage(cause) });
      });
    return () => { current = false; };
  }, [bookingId]);

  const validation = validateReviewDraft({ rating, comment, identity });
  const eligible = state.kind === 'ready'
    && canCreateBookingReview(state.booking.perspective, state.booking.booking_status, state.review);

  async function submit() {
    if (!bookingId || state.kind !== 'ready' || !eligible || !validation.ok || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await createBookingReview(bookingId, { rating, comment, identity });
      const review = await getMyBookingReview(bookingId);
      setState({ ...state, review });
    } catch (cause) {
      setFailure(reviewFailureMessage(cause));
      const review = await getMyBookingReview(bookingId).catch(() => null);
      if (review) setState({ ...state, review });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="requests" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="RESEÑA" title="Calificar servicio" subtitle="Comparte tu experiencia después del trabajo." />}
    >
      {state.kind === 'loading' ? <ActivityIndicator accessibilityRole="progressbar" color={colors.primary} /> : null}
      {state.kind === 'unavailable' ? <ErrorMessage>La contratación no está disponible.</ErrorMessage> : null}
      {state.kind === 'error' ? <ErrorMessage>{state.message}</ErrorMessage> : null}
      {state.kind === 'ready' ? (
        <>
          <View style={styles.context}>
            <UserAvatar
              name={state.booking.worker_display_name}
              path={state.booking.perspective === 'customer' ? avatarPaths[state.booking.booking_id] : profile?.avatar_path}
              size={52}
            />
            <View style={styles.contextCopy}>
              <Text style={styles.title}>{state.booking.service_title}</Text>
              <Text style={styles.meta}>Trabajador: {state.booking.worker_display_name}</Text>
              <Text style={styles.meta}>{formatBookingAmount(state.booking.agreed_price_bob)} · {formatBookingDateTime(state.booking.completed_at ?? state.booking.scheduled_at)}</Text>
            </View>
          </View>
          {state.review ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tu reseña</Text>
              <FeedbackMessage tone="success">La reseña fue enviada y es de solo lectura.</FeedbackMessage>
              <ReviewCard review={state.review} variant="own" />
              <AppButton label="Volver al trabajo" variant="secondary" onPress={() => router.replace({ pathname: '/(app)/booking/[bookingId]', params: { bookingId } } as never)} />
            </View>
          ) : eligible ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tu calificación</Text>
              <RatingPicker value={rating} onChange={setRating} />
              {!validation.ok && rating !== null ? <ErrorMessage>{validation.ratingError}</ErrorMessage> : null}
              <FormField label="Comentario opcional" value={comment} onChangeText={setComment} multiline placeholder="Cuenta cómo fue el servicio" />
              <IdentityPicker value={identity} onChange={setIdentity} disabled={submitting} />
              {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
              <AppButton label="Enviar reseña" icon="send" disabled={!validation.ok} loading={submitting} onPress={() => void submit()} />
            </View>
          ) : (
            <FeedbackMessage tone="info">Solo el cliente puede reseñar una contratación completada.</FeedbackMessage>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function IdentityPicker({ value, onChange, disabled }: { value: ReviewIdentity; onChange: (value: ReviewIdentity) => void; disabled: boolean }) {
  const selected = reviewIdentityOptions.find((option) => option.value === value);
  return (
    <View style={styles.identityGroup}>
      <Text style={styles.identityTitle}>¿Cómo quieres publicarla?</Text>
      <View accessibilityRole="radiogroup" style={styles.identityRow}>
        {reviewIdentityOptions.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.identityOption, checked && styles.identitySelected, pressed && styles.ratingPressed]}
            >
              <View style={[styles.radio, checked && styles.radioChecked]}>{checked ? <View style={styles.radioDot} /> : null}</View>
              <Text style={[styles.identityLabel, checked && styles.identityLabelChecked]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.meta}>{selected?.description}</Text>
    </View>
  );
}

function RatingPicker({ value, onChange }: { value: number | null; onChange: (rating: number) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.ratingRow}>
      {[1, 2, 3, 4, 5].map((rating) => (
        <Pressable
          key={rating}
          accessibilityLabel={`${rating} ${rating === 1 ? 'estrella' : 'estrellas'}`}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === rating }}
          onPress={() => onChange(rating)}
          style={({ pressed }) => [styles.ratingButton, value === rating && styles.ratingSelected, pressed && styles.ratingPressed]}
        >
          <AppIcon name={value !== null && rating <= value ? 'star' : 'starOutline'} color={value !== null && rating <= value ? colors.warning : colors.textSecondary} size={28} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.xl },
  context: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xs, paddingVertical: spacing.lg, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.transparent },
  contextCopy: { flex: 1, gap: spacing.xs },
  title: { color: colors.navy, ...typography.title },
  meta: { color: colors.textSecondary, ...typography.body },
  section: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 2, borderTopColor: colors.ink, backgroundColor: colors.transparent },
  sectionTitle: { color: colors.navy, ...typography.section },
  ratingRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  ratingButton: { minWidth: sizing.touchTarget, minHeight: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, backgroundColor: colors.surface },
  ratingSelected: { borderColor: colors.warning, backgroundColor: colors.warningSoft },
  ratingPressed: { opacity: 0.75 },
  identityGroup: { gap: spacing.sm },
  identityTitle: { color: colors.navy, ...typography.label },
  identityRow: { gap: spacing.sm },
  identityOption: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, backgroundColor: colors.surface },
  identitySelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radio: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.borderStrong, borderRadius: radii.pill },
  radioChecked: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: radii.pill, backgroundColor: colors.primary },
  identityLabel: { flex: 1, color: colors.text, ...typography.body },
  identityLabelChecked: { color: colors.navy, fontWeight: '700' },
});
