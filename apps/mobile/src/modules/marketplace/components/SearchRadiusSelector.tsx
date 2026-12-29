import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { radiusLabel, radiusOptionsFor, type SearchRadiusKm } from '@/modules/marketplace/search-radius';

/** IMP-069: one-tap search radius, shared by Explorar and the full-screen map. */
export function SearchRadiusSelector({ radiusKm, onChange, disabled = false, hasLocation }: {
  radiusKm: SearchRadiusKm;
  onChange: (radiusKm: SearchRadiusKm) => void;
  disabled?: boolean;
  /** Without a location the first tap asks for it. */
  hasLocation: boolean;
}) {
  return (
    <View style={styles.root}>
      <View style={styles.heading}>
        <Text style={styles.label}>Radio de búsqueda</Text>
        {!hasLocation ? <Text style={styles.hint}>Usa tu ubicación</Text> : null}
      </View>
      <View style={styles.options}>
        {radiusOptionsFor(radiusKm).map((option) => {
          const selected = option === radiusKm;
          return (
            <Pressable
              accessibilityLabel={option === null ? 'Buscar sin límite de distancia' : `Buscar a menos de ${option} km`}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              key={option ?? 'unlimited'}
              onPress={() => { if (!selected) onChange(option); }}
              style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}
            >
              <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{radiusLabel(option)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  hint: { color: colors.textSecondary, ...typography.caption },
  // Shares the row between all options and wraps when they do not fit, so none is cut off.
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  option: { flexGrow: 1, minWidth: sizing.touchTarget, minHeight: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.lg, backgroundColor: colors.surface },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  optionLabel: { color: colors.text, ...typography.label },
  optionLabelSelected: { color: colors.white },
  pressed: { opacity: 0.72 },
});
