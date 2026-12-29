import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, sizing, spacing, typography } from '@/constants/theme';

export function SettingsRow({ icon, title, subtitle, onPress, danger = false }: {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const foreground = danger ? colors.danger : colors.ink;
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.icon}><AppIcon name={icon} color={foreground} size={sizing.iconMd} /></View>
      <View style={styles.copy}>
        <Text style={[styles.title, danger && styles.dangerText]}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {onPress ? <AppIcon name="chevronRight" color={danger ? colors.danger : colors.textSecondary} size={sizing.iconSm} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.transparent },
  pressed: { backgroundColor: colors.surfaceMuted },
  icon: { width: 32, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  copy: { flex: 1, gap: spacing.xxs },
  title: { color: colors.ink, ...typography.bodyStrong },
  dangerText: { color: colors.danger },
  subtitle: { color: colors.textSecondary, ...typography.caption },
});
