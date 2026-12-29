import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { MarketplaceWorkerMapProps } from '@/modules/marketplace/components/MarketplaceWorkerMap.types';

export function MarketplaceWorkerMap({ points, compact = false }: MarketplaceWorkerMapProps) {
  if (compact) return null;
  return (
    <View style={styles.root}>
      <AppIcon color={colors.primary} name="location" size={sizing.iconLg} />
      <Text style={styles.title}>Mapa interactivo disponible en Android</Text>
      <Text style={styles.copy}>{points.length} ubicación{points.length === 1 ? '' : 'es'} aproximada{points.length === 1 ? '' : 's'} preparada{points.length === 1 ? '' : 's'}.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  title: { color: colors.navy, textAlign: 'center', ...typography.section },
  copy: { color: colors.textSecondary, textAlign: 'center', ...typography.body },
});
