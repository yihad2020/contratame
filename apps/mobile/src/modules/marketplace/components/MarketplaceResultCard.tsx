import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { FavoriteButton } from '@/modules/favorite/components/FavoriteButton';
import type { SearchRating } from '@/modules/marketplace/search/search-engine';
import type { MarketplaceResult } from '@/modules/marketplace/types';
import { formatMarketplaceDistance, formatMarketplacePrice } from '@/modules/marketplace/validation';
import { AvailabilityPill } from '@/modules/worker-summary/components/AvailabilityPill';
import { TrustBadges } from '@/modules/worker-summary/components/TrustBadges';
import type { WorkerSummary } from '@/modules/worker-summary/worker-summary-model';

export function MarketplaceResultCard({ result, onOpen, avatarPath = null, rating = null, summary = null, isFavorite, onToggleFavorite }: {
  result: MarketplaceResult;
  onOpen: () => void;
  avatarPath?: string | null;
  /** Average of real public reviews; hidden when the worker has none. */
  rating?: SearchRating | null;
  /** Availability and real trust figures; the card works without them. */
  summary?: WorkerSummary | null;
  /** Undefined until the real state is known; the heart stays hidden. */
  isFavorite?: boolean;
  onToggleFavorite?: (wasFavorite: boolean) => void;
}) {
  const distance = formatMarketplaceDistance(result.distance_m);
  const location = `${distance ? `${distance} · ` : ''}${result.public_area_label}, ${result.city}`;
  const experience = result.years_experience === null
    ? 'Experiencia no indicada'
    : `${result.years_experience} años de experiencia`;
  const price = formatMarketplacePrice(result.pricing_type, result.price_bob);

  const showHeart = isFavorite !== undefined && onToggleFavorite !== undefined;

  return (
    <View>
    <Pressable
      accessibilityLabel={`Ver perfil de ${result.display_name}`}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      testID={`marketplace-result-${result.worker_id}`}
    >
      <View pointerEvents="none" style={styles.cornerAccent} />
      <View style={styles.header}>
        <View style={styles.avatarRing}>
          <UserAvatar name={result.display_name} path={avatarPath} size={68} />
        </View>
        <View style={styles.identity}>
          <Text numberOfLines={1} style={[styles.name, showHeart && styles.nameWithHeart]}>{result.display_name}</Text>
          <TrustBadges
            averageRating={summary?.averageRating}
            completedBookingCount={summary?.completedBookingCount}
            isVerified={result.is_verified}
            max={2}
            reviewCount={summary?.reviewCount}
          />
          {rating ? (
            <View accessibilityLabel={`Calificación ${rating.average.toFixed(1)} de 5, ${rating.count} reseña${rating.count === 1 ? '' : 's'}`} accessible style={styles.verified}>
              <AppIcon name="star" color={colors.ochre} size={16} />
              <Text style={styles.ratingText}>{rating.average.toFixed(1)}</Text>
              <Text style={styles.ratingCount}>({rating.count})</Text>
            </View>
          ) : null}
          <View style={styles.categoryChip}>
            <AppIcon name="tools" color={colors.primary} size={16} />
            <Text numberOfLines={1} style={styles.category}>{result.category_name}</Text>
          </View>
          <Text numberOfLines={2} style={styles.serviceTitle}>{result.service_title}</Text>
          {result.match_cue ? <Text numberOfLines={1} style={styles.matchCue}>{result.match_cue}</Text> : null}
          <View style={styles.locationRow}>
            <AppIcon name="location" color={colors.textSecondary} size={sizing.iconSm} />
            <Text style={styles.location} numberOfLines={1}>{location}</Text>
          </View>
        </View>
      </View>
      <AvailabilityPill summary={summary} />
      {result.service_description ? <Text numberOfLines={2} style={styles.description}>{result.service_description}</Text> : null}
      <View style={styles.factsRow}>
        <View style={styles.experienceChip}>
          <AppIcon name="briefcase" color={colors.success} size={sizing.iconSm} />
          <Text numberOfLines={2} style={styles.experience}>{experience}</Text>
        </View>
        <View style={styles.priceColumn}>
          <Text style={styles.priceHint}>Precio</Text>
          <Text numberOfLines={2} style={styles.price}>{price}</Text>
        </View>
      </View>
      <View style={styles.action}>
        <Text style={styles.actionLabel}>Ver perfil</Text>
        <AppIcon name="chevronRight" color={colors.white} size={sizing.iconSm} />
      </View>
    </Pressable>
    {showHeart ? (
      <View style={styles.heart}>
        <FavoriteButton isFavorite={isFavorite} onToggle={onToggleFavorite} workerName={result.display_name} />
      </View>
    ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    overflow: 'hidden',
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.995 }] },
  cornerAccent: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 88,
    height: 8,
    borderBottomLeftRadius: radii.md,
    backgroundColor: colors.navy,
  },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  avatarRing: {
    width: 74,
    height: 74,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.white,
  },
  identity: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { paddingRight: spacing.xl, color: colors.text, ...typography.section },
  verified: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  nameWithHeart: { paddingRight: sizing.touchTarget },
  heart: { position: 'absolute', top: spacing.md, right: spacing.sm },
  ratingText: { color: colors.text, ...typography.caption, fontWeight: '700' },
  ratingCount: { color: colors.textSecondary, ...typography.caption },
  matchCue: { color: colors.textSecondary, ...typography.caption },
  categoryChip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BFD6F6',
    borderRadius: radii.pill,
    backgroundColor: '#EDF5FF',
  },
  category: { flexShrink: 1, color: colors.primaryPressed, ...typography.caption, fontWeight: '800' },
  serviceTitle: { color: colors.ink, ...typography.caption, fontWeight: '600' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  location: { flex: 1, color: colors.textSecondary, ...typography.caption },
  description: { color: colors.textSecondary, ...typography.body },
  factsRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.sm },
  experienceChip: {
    flexShrink: 1,
    maxWidth: '62%',
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#A9DDB8',
    borderRadius: radii.pill,
    backgroundColor: '#F0FAF3',
  },
  experience: { flexShrink: 1, color: colors.success, ...typography.caption, fontWeight: '800' },
  priceColumn: { flex: 1, alignItems: 'flex-end', gap: spacing.xxs },
  priceHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 14 },
  price: { maxWidth: '100%', color: colors.ink, textAlign: 'right', ...typography.label, fontWeight: '700' },
  action: {
    minHeight: sizing.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  actionLabel: { color: colors.white, ...typography.bodyStrong },
});
