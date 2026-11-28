import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, radii, sizing } from '@/constants/theme';

export function IconButton({
  accessibilityLabel,
  icon,
  onPress,
  active = false,
  disabled = false,
  tone = 'primary',
}: {
  accessibilityLabel: string;
  icon: AppIconName;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  tone?: 'primary' | 'neutral' | 'danger';
}) {
  const iconColor = tone === 'danger' ? colors.danger : active || tone === 'primary' ? colors.primary : colors.textSecondary;
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.target, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={[styles.surface, active && styles.activeSurface, tone === 'danger' && styles.dangerSurface]}>
        <AppIcon name={icon} color={iconColor} size={sizing.iconMd} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  surface: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  activeSurface: { backgroundColor: colors.primarySoft },
  dangerSurface: { backgroundColor: colors.dangerSoft },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
});
