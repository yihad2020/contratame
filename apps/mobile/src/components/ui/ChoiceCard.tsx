import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

export function ChoiceCard({
  title,
  description,
  icon,
  accent = 'primary',
  onPress,
}: {
  title: string;
  description: string;
  icon: AppIconName;
  accent?: 'primary' | 'green';
  onPress: () => void;
}) {
  const iconColor = accent === 'green' ? colors.success : colors.primary;
  const iconBackground = accent === 'green' ? colors.greenSoft : colors.primarySoft;
  const featured = accent === 'primary';

  return (
    <Pressable
      accessibilityHint="Abre información sobre esta opción"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, featured && styles.featured, pressed && (featured ? styles.featuredPressed : styles.pressed)]}
    >
      <View style={[styles.iconBox, { backgroundColor: featured ? colors.transparent : iconBackground }]}>
        <AppIcon name={icon} color={featured ? colors.white : iconColor} size={sizing.iconLg} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.title, featured && styles.featuredTitle]}>{title}</Text>
        <Text style={[styles.description, featured && styles.featuredDescription]}>{description}</Text>
      </View>
      <AppIcon name="chevronRight" color={featured ? colors.white : colors.textSecondary} size={sizing.iconSm} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.transparent,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
  },
  featured: { backgroundColor: colors.primary, borderColor: colors.primary, paddingHorizontal: spacing.lg },
  featuredPressed: { backgroundColor: colors.primaryPressed, borderColor: colors.primaryPressed },
  pressed: { backgroundColor: colors.surfaceMuted, borderColor: colors.borderStrong },
  iconBox: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, ...typography.bodyStrong },
  description: { color: colors.textSecondary, ...typography.caption },
  featuredTitle: { color: colors.white, ...typography.section },
  featuredDescription: { color: colors.textOnDark },
});
