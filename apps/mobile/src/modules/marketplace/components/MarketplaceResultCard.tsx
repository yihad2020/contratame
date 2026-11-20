import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import type { MarketplaceResult } from '@/modules/marketplace/types';
import { formatMarketplaceDistance, formatMarketplacePrice } from '@/modules/marketplace/validation';
import { WORKER_VERIFIED_LABEL } from '@/modules/verification/verification-model';

export function MarketplaceResultCard({ result, onOpen, avatarPath = null }: { result: MarketplaceResult; onOpen: () => void; avatarPath?: string | null }) {
  const distance = formatMarketplaceDistance(result.distance_m);
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.topRow}>
        <UserAvatar name={result.display_name} path={avatarPath} size={50} />
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{result.display_name}</Text>
            {result.is_verified ? <View style={styles.verified}><AppIcon name="certification" color={colors.success} size={14} /><Text style={styles.verifiedText}>{WORKER_VERIFIED_LABEL}</Text></View> : null}
          </View>
          <Text style={styles.category}>{result.category_name} · {result.service_title}</Text>
          <View style={styles.locationRow}>
            <AppIcon name="location" color={colors.textSecondary} size={sizing.iconSm} />
            <Text style={styles.location} numberOfLines={1}>
              {distance ? `${distance} · ` : ''}{result.public_area_label}, {result.city}
            </Text>
          </View>
        </View>
        <View style={styles.priceColumn}>
          <Text style={styles.priceHint}>precio</Text>
          <Text style={styles.price}>{formatMarketplacePrice(result.pricing_type, result.price_bob)}</Text>
          <AppIcon name="chevronRight" color={colors.textSecondary} size={sizing.iconSm} />
        </View>
      </View>
      {result.service_description ? <Text numberOfLines={2} style={styles.description}>{result.service_description}</Text> : null}
      <Text style={styles.experience}>
        {result.years_experience === null ? 'Experiencia no indicada' : `${result.years_experience} años de experiencia`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingVertical: spacing.lg, backgroundColor: colors.transparent, borderBottomWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.surfaceMuted },
  topRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  identity: { flex: 1, gap: spacing.xxs },
  name: { color: colors.text, ...typography.bodyStrong },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  verified: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.successSoft },
  verifiedText: { color: colors.success, ...typography.caption, fontWeight: '700' },
  category: { color: colors.text, ...typography.caption, fontWeight: '600' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  location: { flex: 1, color: colors.textSecondary, ...typography.caption },
  description: { color: colors.textSecondary, ...typography.caption },
  experience: { color: colors.textSecondary, ...typography.caption },
  priceColumn: { alignItems: 'flex-end', gap: spacing.xxs },
  priceHint: { color: colors.textSecondary, fontSize: 11, lineHeight: 14 },
  price: { color: colors.ink, ...typography.label },
});
