import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';
import { categoryImageBySlug, hasCategoryImage } from '@/modules/marketplace/category-images';
import { loadMarketplaceCategories } from '@/modules/marketplace/marketplace-service';
import type { MarketplaceCategory } from '@/modules/marketplace/types';

/** "Explora por oficio": photo tiles with the trade name underneath (Inicio). */
export function HomeCategoryGrid() {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void loadMarketplaceCategories()
      .then((items) => { if (active) setCategories(items.filter((item) => hasCategoryImage(item.slug))); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, []));

  if (categories.length === 0) return null;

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
            style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
          >
            <View style={styles.tile}>
              <Image
                accessibilityIgnoresInvertColors
                resizeMode="cover"
                source={categoryImageBySlug[category.slug]}
                style={styles.photo}
              />
            </View>
            <Text numberOfLines={2} style={styles.label}>{category.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  heading: { gap: spacing.xxs },
  title: { color: colors.ink, fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: colors.textSecondary, fontSize: 14, lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, columnGap: '2.5%' },
  cell: { width: '23%', alignItems: 'stretch' },
  pressed: { opacity: 0.8 },
  tile: { height: 78, borderRadius: 18, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  // The category photos frame the worker on the right, so anchor the crop there.
  photo: { position: 'absolute', top: 0, right: 0, height: '100%', width: '170%' },
  label: { marginTop: 7, color: colors.ink, textAlign: 'center', fontSize: 13, lineHeight: 16, fontWeight: '600' },
});
