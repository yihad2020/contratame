import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { effectiveFontScale, fitFontSize, screenContentWidth } from '@/lib/responsive';
import { colors, spacing } from '@/constants/theme';
import { categoryImageBySlug, hasCategoryImage } from '@/modules/marketplace/category-images';
import { loadMarketplaceCategories } from '@/modules/marketplace/marketplace-service';
import type { MarketplaceCategory } from '@/modules/marketplace/types';

/** "Explora por oficio": photo tiles with the trade name underneath (Inicio). */
export function HomeCategoryGrid() {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const { width, fontScale } = useWindowDimensions();

  useFocusEffect(useCallback(() => {
    let active = true;
    void loadMarketplaceCategories()
      .then((items) => { if (active) setCategories(items.filter((item) => hasCategoryImage(item.slug))); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, []));

  if (categories.length === 0) return null;

  // One shared size for every label, chosen so the longest trade name never breaks mid-word.
  const gridWidth = screenContentWidth(width);
  const cellWidth = Math.floor((gridWidth - GRID_GAP * (COLUMNS - 1)) / COLUMNS);
  const labels = categories.map((category) => category.name);
  const maxLabel = LABEL_SIZE * effectiveFontScale(fontScale);
  const labelSize = fitFontSize(labels, cellWidth + LABEL_BLEED * 2, { max: maxLabel });
  const labelFit = { fontSize: labelSize, lineHeight: Math.ceil(labelSize * 1.3) };

  return (
    <View style={styles.root}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>Explora por oficio</Text>
        <Text style={styles.subtitle}>Elige una categoría para ver trabajadores</Text>
      </View>
      <View style={styles.grid}>
        {categories.map((category) => (
          <Pressable
            accessibilityLabel={'Explorar ' + category.name}
            accessibilityRole="button"
            key={category.id}
            onPress={() => router.push({ pathname: '/(app)/explore', params: { category: category.slug } } as never)}
            style={({ pressed }) => [styles.cell, { width: cellWidth }, pressed && styles.pressed]}
          >
            <View style={[styles.tile, { height: Math.min(84, Math.max(64, cellWidth)) }]}>
              <Image
                accessibilityIgnoresInvertColors
                resizeMode="cover"
                source={categoryImageBySlug[category.slug]}
                style={styles.photo}
              />
            </View>
            <Text allowFontScaling={false} numberOfLines={2} style={[styles.label, labelFit]}>{category.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const COLUMNS = 4;
const GRID_GAP = spacing.sm;
const LABEL_SIZE = 13;
/** Labels may use part of the gap between tiles. */
const LABEL_BLEED = 3;

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  heading: { gap: spacing.xxs },
  title: { color: colors.ink, fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: colors.textSecondary, fontSize: 14, lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, columnGap: GRID_GAP },
  cell: { alignItems: 'stretch' },
  pressed: { opacity: 0.8 },
  tile: { height: 78, borderRadius: 18, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  // The category photos frame the worker on the right, so anchor the crop there.
  photo: { position: 'absolute', top: 0, right: 0, height: '100%', width: '170%' },
  label: { marginTop: 7, marginHorizontal: -LABEL_BLEED, color: colors.ink, textAlign: 'center', fontSize: 13, lineHeight: 16, fontWeight: '600' },
});
