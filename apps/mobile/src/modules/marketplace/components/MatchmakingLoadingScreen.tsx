import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { MarketplaceFilters } from '@/modules/marketplace/types';
import { pricingLabels, weekdayLabels } from '@/modules/worker/types';

const searchingBear = require('../../../../assets/images/brand/contratame-bear-searching-v1.png');

const messages = [
  'Buscando al trabajador ideal para ti',
  'Revisando opciones disponibles',
  'Preparando tus resultados',
] as const;

export const MATCHMAKING_MIN_DURATION_MS = 5000;

export async function waitForMatchmakingMinimum(
  startedAt: number,
  now = Date.now(),
  sleep: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
) {
  const remaining = Math.max(0, MATCHMAKING_MIN_DURATION_MS - (now - startedAt));
  if (remaining > 0) await sleep(remaining);
}

export type MatchmakingCriterion = { icon: AppIconName; label: string };

export function buildMatchmakingCriteria(
  filters: MarketplaceFilters,
  categoryName: string | null,
): MatchmakingCriterion[] {
  const criteria: MatchmakingCriterion[] = [];
  const query = filters.query?.trim();
  const location = [filters.city, filters.department].filter(Boolean).join(', ');

  if (categoryName) criteria.push({ icon: 'tools', label: categoryName });
  else if (query) criteria.push({ icon: 'search', label: query });

  if (location) criteria.push({ icon: 'location', label: location });
  else if (filters.location) criteria.push({ icon: 'location', label: 'Cerca de ti' });

  if (filters.availabilityDay !== null) {
    criteria.push({ icon: 'calendar', label: weekdayLabels[filters.availabilityDay] });
  }
  if (filters.minYearsExperience !== null) {
    criteria.push({ icon: 'briefcase', label: `${filters.minYearsExperience}+ años` });
  }
  if (filters.pricingType) {
    criteria.push({ icon: 'payment', label: pricingLabels[filters.pricingType] });
  }

  return criteria.slice(0, 3);
}

export function MatchmakingLoadingScreen({
  visible,
  filters,
  categoryName,
}: {
  visible: boolean;
  filters: MarketplaceFilters;
  categoryName: string | null;
}) {
  const { width, height } = useWindowDimensions();
  const [messageIndex, setMessageIndex] = useState(0);
  const criteria = useMemo(
    () => buildMatchmakingCriteria(filters, categoryName),
    [categoryName, filters],
  );
  const compact = height < 700 || width < 350;

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setInterval(() => {
      setMessageIndex((current) => (current + 1) % messages.length);
    }, 1700);
    return () => clearInterval(timer);
  }, [visible]);

  return (
    <Modal animationType="fade" onRequestClose={() => undefined} statusBarTranslucent visible={visible}>
      <SafeAreaView style={styles.safeArea}>
        <View accessibilityLabel={messages[messageIndex]} accessibilityLiveRegion="polite" accessibilityRole="progressbar" accessibilityViewIsModal style={styles.screen}>
          <View style={styles.logo}><BrandLogo width={compact ? 152 : 176} /></View>
          <View style={[styles.card, compact && styles.cardCompact]}>
            <Image
              accessibilityLabel="Oso de Contrátame buscando opciones"
              resizeMode="contain"
              source={searchingBear}
              style={[styles.bear, compact && styles.bearCompact]}
            />
            <ActivityIndicator color={colors.primary} size="large" testID="matchmaking-spinner" />
            <View style={styles.copy}>
              <Text key={messages[messageIndex]} style={[styles.title, compact && styles.titleCompact]}>
                {messages[messageIndex]}
              </Text>
              <Text style={styles.subtitle}>Consideramos tus preferencias para mostrarte opciones relevantes.</Text>
            </View>
            {criteria.length > 0 ? (
              <View accessibilityLabel="Criterios aplicados" style={styles.criteria}>
                {criteria.map((criterion) => (
                  <View key={`${criterion.icon}-${criterion.label}`} style={styles.criterion}>
                    <AppIcon color={colors.primary} name={criterion.icon} size={sizing.iconSm} />
                    <Text numberOfLines={1} style={styles.criterionText}>{criterion.label}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    backgroundColor: colors.background,
  },
  logo: { width: 176, alignItems: 'flex-start' },
  card: {
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
  cardCompact: { gap: spacing.md, paddingVertical: spacing.lg },
  bear: { width: 232, height: 232 },
  bearCompact: { width: 168, height: 168 },
  copy: { alignItems: 'center', gap: spacing.sm },
  title: { color: colors.navy, textAlign: 'center', ...typography.title, fontSize: 25, lineHeight: 30 },
  titleCompact: { fontSize: 21, lineHeight: 26 },
  subtitle: { maxWidth: 340, color: colors.textSecondary, textAlign: 'center', ...typography.body },
  criteria: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  criterion: {
    minHeight: 42,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.background,
  },
  criterionText: { flexShrink: 1, color: colors.text, ...typography.label },
});
