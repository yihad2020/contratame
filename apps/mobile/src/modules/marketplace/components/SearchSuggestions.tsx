import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import type { SearchSuggestion } from '@/modules/marketplace/search/search-engine';
import type { MarketplaceCategory } from '@/modules/marketplace/types';

/** IMP-069: list under the search field while typing. */
export function SearchSuggestionList({ suggestions, title, onSelect }: {
  suggestions: SearchSuggestion[];
  title: string | null;
  onSelect: (suggestion: SearchSuggestion) => void;
}) {
  if (suggestions.length === 0) return null;
  return (
    <View style={styles.list}>
      {title ? <Text style={styles.listTitle}>{title}</Text> : null}
      {suggestions.map((suggestion, index) => (
        <Pressable
          accessibilityLabel={suggestion.kind === 'category' ? `Ver la categoría ${suggestion.label}` : `Buscar ${suggestion.label}`}
          accessibilityRole="button"
          key={suggestion.key}
          onPress={() => onSelect(suggestion)}
          style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.rowPressed]}
        >
          <AppIcon color={suggestion.kind === 'category' ? colors.primary : colors.textSecondary} name={suggestion.kind === 'category' ? 'tools' : 'search'} size={sizing.iconSm} />
          <Text numberOfLines={1} style={styles.rowLabel}>{suggestion.label}</Text>
          {suggestion.kind === 'category' ? <Text style={styles.rowHint}>Categoría</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

export function CategoryChips({ categories, label, onSelect }: {
  categories: MarketplaceCategory[];
  label: string;
  onSelect: (categoryId: string) => void;
}) {
  if (categories.length === 0) return null;
  return (
    <View style={styles.chipGroup}>
      <Text style={styles.chipGroupLabel}>{label}</Text>
      <View style={styles.chips}>
        {categories.map((category) => (
          <Pressable
            accessibilityLabel={`Ver la categoría ${category.name}`}
            accessibilityRole="button"
            key={category.id}
            onPress={() => onSelect(category.id)}
            style={({ pressed }) => [styles.chip, pressed && styles.rowPressed]}
          >
            <Text style={styles.chipLabel}>{category.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, backgroundColor: colors.surface },
  listTitle: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, color: colors.textSecondary, ...typography.caption },
  row: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowPressed: { backgroundColor: colors.surfaceMuted },
  rowLabel: { flex: 1, color: colors.text, ...typography.body },
  rowHint: { color: colors.textSecondary, ...typography.caption },
  chipGroup: { gap: spacing.sm },
  chipGroupLabel: { color: colors.textSecondary, ...typography.caption },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: sizing.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.lg, backgroundColor: colors.surface },
  chipLabel: { color: colors.primary, ...typography.label },
});
