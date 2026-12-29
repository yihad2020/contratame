import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { usePerspective } from '@/modules/perspective/perspective-context';
import type { AppPerspective } from '@/modules/perspective/types';

const options: { value: AppPerspective; label: string }[] = [
  { value: 'customer', label: 'Cliente' },
  { value: 'worker', label: 'Trabajador' },
];

/**
 * The single, intentional mode switch (RF-147). Rendered only for accounts that
 * PostgreSQL reports as approved workers.
 */
export function PerspectiveSwitch() {
  const { perspective, canUseWorkerMode, setPerspective } = usePerspective();
  if (!canUseWorkerMode) return null;
  return (
    <View style={styles.root}>
      <Text style={styles.label}>Estás usando la app en</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Modo de uso" style={styles.group}>
        {options.map((option) => {
          const checked = perspective === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityLabel={`Modo ${option.label.toLowerCase()}`}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => void setPerspective(option.value)}
              style={({ pressed }) => [styles.option, checked && styles.optionChecked, pressed && styles.pressed]}
            >
              <Text numberOfLines={1} style={[styles.optionLabel, checked && styles.optionLabelChecked]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  label: { color: colors.textSecondary, ...typography.caption },
  group: { flexDirection: 'row', padding: spacing.xxs, gap: spacing.xxs, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
  option: { flex: 1, minHeight: sizing.touchTarget - 4, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  optionChecked: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primaryDisabled },
  pressed: { opacity: 0.8 },
  optionLabel: { color: colors.textSecondary, ...typography.label },
  optionLabelChecked: { color: colors.primary, fontWeight: '700' },
});
